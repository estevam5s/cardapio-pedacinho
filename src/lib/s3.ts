import "server-only";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { randomUUID } from "node:crypto";

const bucket = process.env.S3_BUCKET ?? "cardapio";

let client: S3Client | null = null;
function s3() {
  client ??= new S3Client({
    region: process.env.AWS_REGION ?? "us-east-1",
    endpoint: process.env.AWS_ENDPOINT_URL_S3,
    forcePathStyle: true,
  });
  return client;
}

export const TIPOS_IMAGEM: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
export const MAX_IMAGEM = 5 * 1024 * 1024;

/** Valida pelo conteúdo (assinatura do arquivo), não só pela extensão. */
function tipoReal(buf: Buffer): string | null {
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (buf.subarray(0, 4).toString() === "RIFF" && buf.subarray(8, 12).toString() === "WEBP") return "image/webp";
  return null;
}

export async function enviarImagem(arquivo: File, pasta: string): Promise<string> {
  if (arquivo.size === 0) throw new Error("Arquivo vazio.");
  if (arquivo.size > MAX_IMAGEM) throw new Error("A foto passa de 5 MB.");
  const buf = Buffer.from(await arquivo.arrayBuffer());
  const tipo = tipoReal(buf);
  if (!tipo) throw new Error("Formato não aceito. Use JPG, PNG ou WebP.");
  const key = `${pasta}/${randomUUID()}.${TIPOS_IMAGEM[tipo]}`;
  await s3().send(
    new PutObjectCommand({ Bucket: bucket, Key: key, Body: buf, ContentType: tipo }),
  );
  return key;
}

export async function lerImagem(key: string) {
  const r = await s3().send(new GetObjectCommand({ Bucket: bucket, Key: key }));
  return {
    body: await r.Body!.transformToByteArray(),
    tipo: r.ContentType ?? "application/octet-stream",
  };
}

export async function apagarImagem(key: string) {
  await s3().send(new DeleteObjectCommand({ Bucket: bucket, Key: key })).catch(() => {});
}
