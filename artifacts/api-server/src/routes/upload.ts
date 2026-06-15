import { Router, type IRouter } from "express";
import crypto from "crypto";
import { requireAuth } from "../lib/auth";

const router: IRouter = Router();

router.get("/upload/signature", async (req, res): Promise<void> => {
  const auth = await requireAuth(req as any, res as any);
  if (!auth) return;

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME ?? "";
  const apiKey = process.env.CLOUDINARY_API_KEY ?? "";
  const apiSecret = process.env.CLOUDINARY_API_SECRET ?? "";
  const uploadPreset = process.env.CLOUDINARY_UPLOAD_PRESET ?? "";

  const timestamp = Math.floor(Date.now() / 1000);
  const toSign = `timestamp=${timestamp}&upload_preset=${uploadPreset}${apiSecret}`;
  const signature = crypto.createHash("sha1").update(toSign).digest("hex");

  res.json({ signature, timestamp, cloudName, apiKey, uploadPreset });
});

export default router;
