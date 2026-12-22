import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import brumLogo from '../assets/brum-logo.png';

const STORAGE_KEY = 'brum_siero_access_v1';
// SHA-256 digest of the configured access passphrase (plaintext is never stored in bundle)
const EXPECTED_HASH = 'df6723f97ca5d17d3b162896db0cca649f4a6b67f1b7f4a7b39116a30333db1f';
const SESSION_TOKEN = EXPECTED_HASH.slice(0, 16);

// Pure-JS SHA-256 fallback for non-HTTPS local preview environments where crypto.subtle is unavailable
function sha256Fallback(ascii) {
  const rightRotate = (value, amount) => (value >>> amount) | (value << (32 - amount));
  const maxWord = Math.pow(2, 32);
  let result = '';
  const words = [];
  const bytes = new TextEncoder().encode(ascii);
  const asciiBitLength = bytes.length * 8;

  const hash = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ];
  const k = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];

  for (let i = 0; i < bytes.length; i += 1) {
    words[i >> 2] |= bytes[i] << ((3 - (i % 4)) * 8);
  }
  words[bytes.length >> 2] |= 0x80 << ((3 - (bytes.length % 4)) * 8);
  words[(((bytes.length + 8) >> 6) << 4) + 15] = asciiBitLength;

  for (let j = 0; j < words.length; ) {
    const w = words.slice(j, (j += 16));
    const oldHash = hash.slice(0);
    for (let i = 0; i < 64; i += 1) {
      const w15 = w[i - 15];
      const w2 = w[i - 2];
      const a = hash[0];
      const e = hash[4];
      const temp1 =
        hash[7] +
        (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
        ((e & hash[5]) ^ (~e & hash[6])) +
        k[i] +
        (w[i] =
          i < 16
            ? w[i] | 0
            : (w[i - 16] +
                (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                w[i - 7] +
                (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) |
              0);
      const temp2 =
        (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
        ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
      hash.unshift((temp1 + temp2) | 0);
      hash[4] = (hash[4] + temp1) | 0;
      hash.pop();
    }
    for (let i = 0; i < 8; i += 1) {
      hash[i] = (hash[i] + oldHash[i]) | 0;
    }
  }

  for (let i = 0; i < 8; i += 1) {
    for (let j = 3; j + 1; j -= 1) {
      const b = (hash[i] >> (j * 8)) & 255;
      result += (b < 16 ? '0' : '') + b.toString(16);
    }
  }
  void maxWord;
  return result;
}

export async function hashPassphrase(value) {
  const input = String(value ?? '');
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    try {
      const buf = new TextEncoder().encode(input);
      const digest = await window.crypto.subtle.digest('SHA-256', buf);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    } catch {
      return sha256Fallback(input);
    }
  }
  return sha256Fallback(input);
}

export function hasValidAccessSession() {
  if (typeof window === 'undefined') return false;
  try {
    return (
      window.sessionStorage.getItem(STORAGE_KEY) === SESSION_TOKEN ||
      window.localStorage.getItem(STORAGE_KEY) === SESSION_TOKEN
    );
  } catch {
    return false;
  }
}

export function clearAccessSession() {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {}
}

export default function PasswordGate({ onUnlock }) {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    const candidate = password.trim();
    if (!candidate) {
      setErrorMsg('Ingresa la contraseña para continuar.');
      return;
    }

    setSubmitting(true);
    setErrorMsg('');
    try {
      const digest = await hashPassphrase(candidate);
      if (digest === EXPECTED_HASH) {
        try {
          window.sessionStorage.setItem(STORAGE_KEY, SESSION_TOKEN);
          if (remember) {
            window.localStorage.setItem(STORAGE_KEY, SESSION_TOKEN);
          } else {
            window.localStorage.removeItem(STORAGE_KEY);
          }
        } catch {}
        onUnlock();
      } else {
        setErrorMsg('Contraseña incorrecta. Verifica mayúsculas y minúsculas.');
        setPassword('');
        inputRef.current?.focus();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10"
      style={{
        background:
          'radial-gradient(circle at 18% 18%, rgba(0, 146, 164, 0.28), transparent 46%), radial-gradient(circle at 84% 82%, rgba(242, 187, 57, 0.16), transparent 44%), linear-gradient(135deg, #1b0c28 0%, #3a1654 52%, #132238 100%)',
      }}
    >
      <div className="pointer-events-none absolute inset-0 opacity-20 [background-image:radial-gradient(rgba(255,255,255,0.22)_1px,transparent_1px)] [background-size:24px_24px]" />

      <div className="relative z-10 w-full max-w-md rounded-3xl border border-white/15 bg-white/95 p-7 shadow-2xl shadow-purple-950/40 backdrop-blur-xl sm:p-8 dark:border-purple-400/20 dark:bg-[#191124]/95">
        <div className="mb-6 flex flex-col items-center text-center">
          <div
            className="mb-4 flex items-center justify-center rounded-2xl px-5 py-3 shadow-lg shadow-purple-950/20"
            style={{ background: 'linear-gradient(135deg, #662B81 0%, #43195a 100%)' }}
          >
            <img
              src={brumLogo}
              alt="Brum · Comunicación política y digital"
              className="h-10 w-auto object-contain"
            />
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#682C7C]/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#682C7C] dark:bg-purple-500/20 dark:text-purple-200">
            <ShieldCheck className="h-3.5 w-3.5 text-[#008991] dark:text-cyan-300" />
            Acceso Privado
          </span>

          <h1 className="mt-3 font-display text-2xl font-extrabold tracking-tight text-[#292035] dark:text-white">
            Ecosistema Digital Sebastián Siero
          </h1>
          <p className="mt-1 text-xs font-medium text-[#635C72] dark:text-purple-200/75">
            Santa Catarina Pinula · Reporte ejecutivo protegido
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="brum-report-password"
              className="mb-1.5 block text-xs font-semibold text-[#3f3551] dark:text-purple-100"
            >
              Contraseña de acceso
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7c6f91] dark:text-purple-300/70" />
              <input
                ref={inputRef}
                id="brum-report-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                autoComplete="current-password"
                placeholder="Ingresa la contraseña"
                className="w-full rounded-xl border border-[#d9cfe6] bg-white py-3 pl-10 pr-11 text-sm font-medium text-[#292035] shadow-xs outline-none transition focus:border-[#008991] focus:ring-2 focus:ring-[#008991]/25 dark:border-purple-500/30 dark:bg-[#231733] dark:text-white dark:placeholder:text-purple-300/45"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                className="absolute right-2.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#6f6385] transition hover:bg-purple-50 hover:text-[#292035] dark:text-purple-200/75 dark:hover:bg-white/10 dark:hover:text-white"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-xs text-[#635C72] select-none dark:text-purple-200/80">
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
              className="h-4 w-4 rounded border-[#cbbcd9] accent-[#682C7C]"
            />
            Mantener sesión abierta en este navegador
          </label>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:border-rose-500/30 dark:bg-rose-950/50 dark:text-rose-200"
            >
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#682C7C] via-[#532169] to-[#008991] px-4 py-3 font-display text-sm font-bold text-white shadow-lg shadow-purple-900/25 transition hover:brightness-110 active:scale-[0.99] disabled:opacity-60"
          >
            <span>{submitting ? 'Verificando…' : 'Ingresar al reporte'}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <p className="mt-5 text-center text-[11px] text-[#7c738f] dark:text-purple-200/55">
          Brum · Comunicación Política y Digital · Uso confidencial
        </p>
      </div>
    </div>
  );
}
