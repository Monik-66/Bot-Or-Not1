const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
const multer = require("multer");
const ffmpegPath = require("ffmpeg-static");
const { spawn } = require("child_process");

const app = express();
const port = Number(process.env.PORT) || 4000;
const uploadsDir = path.join(__dirname, "uploads");
const rendersDir = path.join(__dirname, "renders");
const acceptedVideoTypes = new Set(["video/mp4", "video/webm", "video/quicktime", "video/x-matroska"]);

fs.mkdirSync(uploadsDir, { recursive: true });
fs.mkdirSync(rendersDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, callback) => {
    callback(null, uploadsDir);
  },
  filename: (_req, file, callback) => {
    const safeBase = path
      .basename(file.originalname, path.extname(file.originalname))
      .replace(/[^a-zA-Z0-9-_]/g, "-")
      .toLowerCase();
    callback(null, `${Date.now()}-${safeBase}${path.extname(file.originalname)}`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 250 * 1024 * 1024,
  },
  fileFilter: (_req, file, callback) => {
    if (!acceptedVideoTypes.has(file.mimetype)) {
      callback(new Error("Unsupported video type."));
      return;
    }
    callback(null, true);
  },
});

app.use(cors());
app.use(express.json());
app.use("/uploads", express.static(uploadsDir));
app.use("/renders", express.static(rendersDir));

function sanitizeCaption(text) {
  return String(text || "")
    .replace(/\\/g, "\\\\")
    .replace(/:/g, "\\:")
    .replace(/'/g, "\\'")
    .replace(/,/g, "\\,")
    .replace(/\[/g, "\\[")
    .replace(/\]/g, "\\]")
    .trim();
}

function renderVideoWithCaptions({ inputPath, outputPath, topText, bottomText }) {
  return new Promise((resolve, reject) => {
    if (!ffmpegPath) {
      reject(new Error("ffmpeg binary is not available."));
      return;
    }

    const fontPath = process.platform === "win32" ? "C\\:/Windows/Fonts/arialbd.ttf" : "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf";
    const top = sanitizeCaption(topText);
    const bottom = sanitizeCaption(bottomText);
    const filterParts = [];

    if (top) {
      filterParts.push(
        `drawtext=fontfile='${fontPath}':text='${top}':fontcolor=white:fontsize=42:borderw=4:bordercolor=black:x=(w-text_w)/2:y=40`
      );
    }

    if (bottom) {
      filterParts.push(
        `drawtext=fontfile='${fontPath}':text='${bottom}':fontcolor=white:fontsize=42:borderw=4:bordercolor=black:x=(w-text_w)/2:y=h-text_h-50`
      );
    }

    if (!filterParts.length) {
      reject(new Error("At least one caption line is required."));
      return;
    }

    const args = [
      "-y",
      "-i",
      inputPath,
      "-vf",
      filterParts.join(","),
      "-c:v",
      "libx264",
      "-preset",
      "veryfast",
      "-crf",
      "23",
      "-c:a",
      "copy",
      outputPath,
    ];

    const ffmpeg = spawn(ffmpegPath, args, { stdio: "ignore" });

    ffmpeg.on("error", reject);
    ffmpeg.on("close", (code) => {
      if (code === 0) {
        resolve();
        return;
      }

      reject(new Error(`ffmpeg exited with code ${code}.`));
    });
  });
}

app.get("/", (_req, res) => {
  res.json({
    service: "meme-video-api",
    status: "running",
    frontend: "Open http://localhost:3000 for the app UI.",
    routes: ["/api/health", "/api/upload", "/api/render", "/api/captions/suggest", "/uploads/:filename", "/renders/:filename"],
  });
});

app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    service: "meme-video-api",
    message: "Backend is ready for uploads and AI caption generation.",
  });
});

app.post("/api/upload", upload.single("video"), (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: "No video file received." });
    return;
  }

  res.status(201).json({
    id: path.parse(req.file.filename).name,
    originalName: req.file.originalname,
    storedName: req.file.filename,
    mimeType: req.file.mimetype,
    size: req.file.size,
    url: `/uploads/${req.file.filename}`,
  });
});

app.post("/api/captions/suggest", (req, res) => {
  const tone = req.body?.tone || "chaotic";
  const title = req.body?.title || "Untitled clip";

  res.json({
    tone,
    title,
    suggestions: [
      `When ${title.toLowerCase()} enters ${tone} mode`,
      "POV: you said this would only take 5 minutes",
      "Nobody: Absolutely nobody: This video:",
    ],
  });
});

app.post("/api/render", async (req, res) => {
  const storedName = req.body?.storedName;
  const topText = req.body?.topText || "";
  const bottomText = req.body?.bottomText || "";

  if (!storedName) {
    res.status(400).json({ error: "storedName is required." });
    return;
  }

  const inputPath = path.join(uploadsDir, path.basename(storedName));

  if (!fs.existsSync(inputPath)) {
    res.status(404).json({ error: "Uploaded video not found." });
    return;
  }

  const outputName = `${Date.now()}-meme-${path.parse(storedName).name}.mp4`;
  const outputPath = path.join(rendersDir, outputName);

  try {
    await renderVideoWithCaptions({
      inputPath,
      outputPath,
      topText,
      bottomText,
    });

    res.json({
      renderedName: outputName,
      url: `/renders/${outputName}`,
    });
  } catch (error) {
    res.status(500).json({ error: error.message || "Render failed." });
  }
});

app.use((error, _req, res, _next) => {
  if (error instanceof multer.MulterError) {
    res.status(400).json({ error: error.message });
    return;
  }

  res.status(400).json({ error: error.message || "Unexpected server error." });
});

app.listen(port, () => {
  console.log(`Meme video backend running on http://localhost:${port}`);
});
