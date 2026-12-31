import 'dotenv/config';
import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

// Shared Gemini client for text & structured JSON voice command parsing
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

// Dedicated v1beta client for audio transcription
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

function requireApiKey(res: express.Response): boolean {
  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({
      error: 'Gemini API key is not configured on the server. Please check Settings > Secrets. Built-in offline autocorrection still works.',
    });
    return false;
  }
  return true;
}

function getSchemaForMode(mode: string) {
  if (mode === 'purchase') {
    return {
      type: 'object',
      properties: {
        summary: { type: 'string', description: 'Short plain-language confirmation of extracted fields.' },
        itemCode: { type: 'string', description: 'Matching inventory item code from provided catalog, or empty string if unclear.' },
        itemName: { type: 'string', description: 'Matching reagent/item name from catalog.' },
        qty: { type: 'number', description: 'Quantity as a positive number.' },
        unitRate: { type: 'number', description: 'Optional unit rate in INR if mentioned.' },
        gstPercent: { type: 'number', description: 'Optional GST percentage if mentioned (0, 5, 12, or 18).' },
        partyOrSection: { type: 'string', description: 'Supplier or department name if mentioned.' },
        batchNo: { type: 'string', description: 'Batch or lot number if mentioned.' },
        remarks: { type: 'string', description: 'Corrected notes or remarks (invoice ref, expiry, reason).' },
      },
      required: ['summary'],
    };
  }

  if (mode === 'lab-report') {
    return {
      type: 'object',
      properties: {
        summary: { type: 'string', description: 'Short plain-language summary of filled results and notes.' },
        patientName: { type: 'string', description: 'Patient name only if explicitly spoken.' },
        age: { type: 'number', description: 'Patient age only if explicitly spoken.' },
        sex: { type: 'string', description: 'Male, Female, or Other only if explicitly spoken.' },
        results: {
          type: 'array',
          description: 'List of parameter results matched to the report parameter names.',
          items: {
            type: 'object',
            properties: {
              paramName: { type: 'string', description: 'Exact parameter name from the provided list.' },
              value: { type: 'string', description: 'Numeric or qualitative result value (e.g. "13.4", "Negative", "Positive").' },
              flag: { type: 'string', description: 'Optional flag: Normal, Low, High, Abnormal, or empty.' },
            },
            required: ['paramName', 'value'],
          },
        },
        remarks: { type: 'string', description: 'Proofread and spell-corrected clinical remarks or impression.' },
        verifiedBy: { type: 'string', description: 'Pathologist/signatory name only if explicitly spoken.' },
      },
      required: ['summary', 'results'],
    };
  }

  // billing
  return {
    type: 'object',
    properties: {
      summary: { type: 'string', description: 'Short plain-language summary of extracted bill details.' },
      visitType: { type: 'string', description: 'OP, IP, or Lab if mentioned.' },
      patientName: { type: 'string', description: 'Patient full name with proper capitalization.' },
      age: { type: 'number', description: 'Patient age in years.' },
      sex: { type: 'string', description: 'Male, Female, or Other.' },
      phone: { type: 'string', description: 'Phone number digits only if spoken.' },
      wardBed: { type: 'string', description: 'Ward/bed number if IP visit.' },
      priority: { type: 'string', description: 'Routine, Urgent, or STAT.' },
      doctorName: { type: 'string', description: 'Closest matching doctor name from provided catalog.' },
      testCodes: {
        type: 'array',
        items: { type: 'string' },
        description: 'Exact test codes from the provided catalog that match the spoken investigations.',
      },
      paymentMode: { type: 'string', description: 'Cash, UPI, Card, IP Credit, or TPA Credit.' },
      discountAmount: { type: 'number', description: 'Total discount in INR if spoken.' },
      paidAmount: { type: 'number', description: 'Amount collected now if spoken.' },
      provisionalNotes: { type: 'string', description: 'Spell-corrected clinical indication or notes.' },
    },
    required: ['summary', 'testCodes'],
  };
}

function getSystemInstructionForMode(mode: string) {
  if (mode === 'purchase') {
    return (
      'You are an accurate hospital lab inventory & purchase voice assistant for Gurumurthy Lab Suite (India). ' +
      'Convert the spoken/typed transcript into structured JSON for a Purchase Entry, Purchase Order, or Stock Movement. ' +
      'Match reagent/item names and supplier names closely to the provided catalog. Fix spelling errors in medical/reagent terminology. ' +
      'Only populate fields explicitly implied by the transcript; omit or leave empty fields not mentioned.'
    );
  }
  if (mode === 'lab-report') {
    return (
      'You are an accurate clinical diagnostic lab report voice assistant following Indian NABL/ICMR terminology. ' +
      'Map spoken test values to the exact parameter names provided in the context. Normalize Indian number words (e.g. "2.5 lakh" -> "250000" or "2.5" matching standard unit convention in the parameter hint). ' +
      'Fix spelling errors in clinical remarks. Only include parameters and fields actually mentioned.'
    );
  }
  return (
    'You are an accurate hospital lab billing voice assistant for Gurumurthy Lab Suite (India). ' +
    'Extract patient details, visit type (OP/IP/Lab), priority, matching doctor name, matching lab test codes from the catalog, payment mode, discount, and notes. ' +
    'Fix spelling mistakes in names and medical terms. Only return testCodes that exist in the provided catalog.'
  );
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, geminiConfigured: Boolean(process.env.GEMINI_API_KEY) });
  });

  // In-memory OTP store (TTL: 10 minutes, max 5 failed attempts)
  interface OtpRecord {
    codeHash: string;
    salt: string;
    expiresAt: number;
    attempts: number;
    verified: boolean;
    resetToken?: string;
  }
  const otpStore = new Map<string, OtpRecord>();

  const normalizeOtpKey = (raw: string): string => {
    const trimmed = raw.trim().toLowerCase();
    if (trimmed.includes('@')) return `email:${trimmed}`;
    const digits = trimmed.replace(/\D/g, '');
    if (digits.length >= 10) return `phone:${digits.slice(-10)}`;
    return `id:${trimmed}`;
  };

  app.post('/api/auth/request-otp', (req, res) => {
    const { identifier } = req.body ?? {};
    if (!identifier || typeof identifier !== 'string' || !identifier.trim()) {
      res.status(400).json({ error: 'Please provide an email ID or phone number.' });
      return;
    }
    const key = normalizeOtpKey(identifier);
    const code = String(crypto.randomInt(100000, 1000000));
    const salt = crypto.randomBytes(16).toString('hex');
    const codeHash = crypto.scryptSync(code, salt, 32).toString('hex');
    const expiresAt = Date.now() + 10 * 60 * 1000;

    otpStore.set(key, { codeHash, salt, expiresAt, attempts: 0, verified: false });

    // No external SMS/SMTP provider is configured in this environment, so we return
    // the code explicitly tagged as an in-app verification code instead of claiming SMS/email delivery.
    const smsEmailConfigured = Boolean(process.env.SMTP_HOST || process.env.SMS_API_KEY);
    res.json({
      ok: true,
      expiresInMinutes: 10,
      deliveryMode: smsEmailConfigured ? 'gateway' : 'in-app',
      verificationCode: smsEmailConfigured ? undefined : code,
    });
  });

  app.post('/api/auth/verify-otp', (req, res) => {
    const { identifier, code } = req.body ?? {};
    if (!identifier || typeof identifier !== 'string' || !code || typeof code !== 'string') {
      res.status(400).json({ error: 'Identifier and 6-digit OTP code are required.' });
      return;
    }
    const key = normalizeOtpKey(identifier);
    const record = otpStore.get(key);
    if (!record) {
      res.status(400).json({ error: 'No active OTP found. Please request a new OTP.' });
      return;
    }
    if (Date.now() > record.expiresAt) {
      otpStore.delete(key);
      res.status(400).json({ error: 'OTP has expired. Please request a new OTP.' });
      return;
    }
    if (record.attempts >= 5) {
      otpStore.delete(key);
      res.status(429).json({ error: 'Too many invalid attempts. Please request a new OTP.' });
      return;
    }
    const candidateHash = crypto.scryptSync(code.trim(), record.salt, 32);
    const expectedHash = Buffer.from(record.codeHash, 'hex');
    const match =
      candidateHash.length === expectedHash.length && crypto.timingSafeEqual(candidateHash, expectedHash);
    if (!match) {
      record.attempts += 1;
      res.status(400).json({ error: `Invalid OTP code. ${Math.max(0, 5 - record.attempts)} attempt(s) left.` });
      return;
    }
    record.verified = true;
    record.resetToken = crypto.randomBytes(24).toString('hex');
    res.json({ ok: true, resetToken: record.resetToken });
  });

  app.post('/api/auth/consume-reset-token', (req, res) => {
    const { identifier, resetToken } = req.body ?? {};
    if (!identifier || !resetToken) {
      res.status(400).json({ error: 'Missing reset token.' });
      return;
    }
    const key = normalizeOtpKey(String(identifier));
    const record = otpStore.get(key);
    if (!record || !record.verified || record.resetToken !== resetToken || Date.now() > record.expiresAt) {
      res.status(400).json({ error: 'Reset session expired or invalid. Please verify OTP again.' });
      return;
    }
    otpStore.delete(key);
    res.json({ ok: true });
  });

  app.post('/api/gemini/transcribe-audio', async (req, res) => {
    if (!requireApiKey(res)) return;
    try {
      const { audioBase64, mimeType } = req.body ?? {};
      if (!audioBase64 || typeof audioBase64 !== 'string') {
        res.status(400).json({ error: 'Missing audioBase64 payload.' });
        return;
      }
      const allowedMime = typeof mimeType === 'string' && mimeType.startsWith('audio/')
        ? mimeType.split(';')[0]
        : 'audio/webm';

      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.5-transcribe',
        input: [
          {
            type: 'audio',
            data: audioBase64,
            mime_type: allowedMime,
          },
          {
            type: 'text',
            text: 'Transcribe this hospital diagnostic lab voice dictation accurately. Keep numbers, units, Indian names, reagent names, and medical terms exact.',
          },
        ],
        store: false,
      });

      const transcript = (interaction.output_text ?? '').trim();
      res.json({ transcript });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Audio transcription failed.';
      console.error('transcribe-audio error:', message);
      res.status(502).json({ error: message });
    }
  });

  app.post('/api/gemini/voice-parse', async (req, res) => {
    if (!requireApiKey(res)) return;
    try {
      const { mode, transcript, context } = req.body ?? {};
      if (!['purchase', 'lab-report', 'billing'].includes(mode)) {
        res.status(400).json({ error: 'Invalid mode. Expected purchase, lab-report, or billing.' });
        return;
      }
      if (!transcript || typeof transcript !== 'string' || !transcript.trim()) {
        res.status(400).json({ error: 'Transcript text is required.' });
        return;
      }

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: getSystemInstructionForMode(mode),
        input: JSON.stringify({
          transcript: transcript.trim(),
          catalogContext: context ?? {},
        }),
        generation_config: {
          thinking_level: 'low',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: getSchemaForMode(mode),
        },
        store: false,
      });

      const rawText = (interaction.output_text ?? '').trim();
      const cleaned = rawText
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();

      let parsed: Record<string, unknown>;
      try {
        parsed = cleaned ? JSON.parse(cleaned) : {};
      } catch {
        res.status(502).json({
          error: 'Voice AI returned an invalid format. Please try again or use built-in offline Smart Fill.',
        });
        return;
      }

      res.json({ parsed });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Voice AI parsing failed.';
      console.error('voice-parse error:', message);
      res.status(502).json({ error: message });
    }
  });

  // Guarantee /api/* always returns JSON instead of SPA HTML fallback
  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  // Mount Vite middleware in development, static dist files in production
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Gurumurthy Lab Suite server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
