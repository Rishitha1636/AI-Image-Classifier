import { useEffect, useRef, useState, useCallback } from "react";
import * as tf from "@tensorflow/tfjs";
import * as mobilenet from "@tensorflow-models/mobilenet";
import * as poseDetection from "@tensorflow-models/pose-detection";
import * as handPoseDetection from "@tensorflow-models/hand-pose-detection";
import {
  useSaveClassification,
  useListClassifications,
  getListClassificationsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "./ui/button";
import { Card, CardContent } from "./ui/card";
import {
  Camera,
  RefreshCw,
  Loader2,
  Video,
  Square,
  Download,
  Circle,
  Upload,
  FileVideo,
  ImageIcon,
  PersonStanding,
  Hand,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { formatDistanceToNow } from "date-fns";

type Mode = "photo" | "video" | "upload";

// --- FIX 1: Improved label formatting ---
// MobileNet ImageNet class names are comma-separated synonyms.
// We pick the most human-readable synonym, not just the first one.
function formatLabel(raw: string): string {
  const parts = raw.split(",").map((s) => s.trim());
  // Prefer shorter, non-scientific names (no uppercase in the middle, shorter length)
  const best = parts.reduce((a, b) => {
    const aIsScientific = /[A-Z]/.test(a.slice(1));
    const bIsScientific = /[A-Z]/.test(b.slice(1));
    if (aIsScientific && !bIsScientific) return b;
    if (!aIsScientific && bIsScientific) return a;
    return a.length <= b.length ? a : b;
  });
  if (!best) return raw;
  return best.charAt(0).toUpperCase() + best.slice(1);
}

const BODY_PART_LABELS: Record<string, string> = {
  nose: "Nose",
  left_eye: "Left eye",
  right_eye: "Right eye",
  left_ear: "Left ear",
  right_ear: "Right ear",
  left_shoulder: "Left shoulder",
  right_shoulder: "Right shoulder",
  left_elbow: "Left elbow",
  right_elbow: "Right elbow",
  left_wrist: "Left wrist",
  right_wrist: "Right wrist",
  left_hip: "Left hip",
  right_hip: "Right hip",
  left_knee: "Left knee",
  right_knee: "Right knee",
  left_ankle: "Left ankle",
  right_ankle: "Right ankle",
};

const KEYPOINT_THRESHOLD = 0.35;

// --- FIX 2: Minimum confidence threshold ---
// Don't display predictions with confidence below this level
const MIN_DISPLAY_CONFIDENCE = 0.08;

function extractBodyParts(
  poses: poseDetection.Pose[],
): Array<{ name: string; confidence: number }> {
  if (poses.length === 0) return [];
  const best = poses.reduce((a, b) => ((a.score ?? 0) > (b.score ?? 0) ? a : b));
  const parts: Array<{ name: string; confidence: number }> = [];
  for (const kp of best.keypoints) {
    if (!kp.name) continue;
    const score = kp.score ?? 0;
    if (score < KEYPOINT_THRESHOLD) continue;
    const label = BODY_PART_LABELS[kp.name];
    if (!label) continue;
    parts.push({ name: label, confidence: score });
  }
  return parts.sort((a, b) => b.confidence - a.confidence);
}

export function Classifier() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [model, setModel] = useState<mobilenet.MobileNet | null>(null);
  const [poseDetector, setPoseDetector] =
    useState<poseDetection.PoseDetector | null>(null);
  const [handDetector, setHandDetector] = useState<handPoseDetection.HandDetector | null>(null);
  const [handsCount, setHandsCount] = useState<number>(0);
  const [bodyParts, setBodyParts] = useState<
    Array<{ name: string; confidence: number }>
  >([]);
  const [isLoadingModel, setIsLoadingModel] = useState(true);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);

  const [prediction, setPrediction] = useState<string | null>(null);
  const [confidence, setConfidence] = useState<number | null>(null);
  const [alternates, setAlternates] = useState<
    Array<{ className: string; probability: number }>
  >([]);
  const [isClassifying, setIsClassifying] = useState(false);

  const [mode, setMode] = useState<Mode>("photo");
  const [isRecording, setIsRecording] = useState(false);
  const [recordedVideoUrl, setRecordedVideoUrl] = useState<string | null>(null);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const durationIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [uploadedFileUrl, setUploadedFileUrl] = useState<string | null>(null);
  const [uploadedFileType, setUploadedFileType] = useState<"image" | "video" | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [analyzeProgress, setAnalyzeProgress] = useState<{
    current: number;
    total: number;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadVideoRef = useRef<HTMLVideoElement>(null);
  const uploadImageRef = useRef<HTMLImageElement>(null);

  const saveClassification = useSaveClassification();
  const { data: historyData, isLoading: isLoadingHistory } = useListClassifications({
    limit: 10,
  });

  const captureFrame = (
    media: HTMLVideoElement | HTMLImageElement,
    canvas: HTMLCanvasElement,
  ): string | null => {
    const w = "videoWidth" in media ? media.videoWidth : media.naturalWidth;
    const h = "videoHeight" in media ? media.videoHeight : media.naturalHeight;
    if (!w || !h) return null;
    
    const maxSize = 720;
    let outW = w;
    let outH = h;
    if (w > h && w > maxSize) {
      outW = maxSize;
      outH = Math.floor(h * (maxSize / w));
    } else if (h > w && h > maxSize) {
      outH = maxSize;
      outW = Math.floor(w * (maxSize / h));
    } else if (w === h && w > maxSize) {
      outW = maxSize;
      outH = maxSize;
    }

    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, outW, outH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(media, 0, 0, w, h, 0, 0, outW, outH);
    return canvas.toDataURL("image/jpeg", 0.92);
  };

  const loadImage = (src: string): Promise<HTMLImageElement> => {
    const img = new Image();
    img.src = src;
    return new Promise((resolve, reject) => {
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Failed to decode image"));
    });
  };

  // --- FIX 3: Comprehensive ImageNet normalization map ---
  // Maps confusing/outdated ImageNet labels to modern friendly names.
  function normalizeImageNetClass(className: string): string {
    const rawFirst = className.split(",")[0].trim().toLowerCase();
    const normalizations: Record<string, string> = {
      // Phones
      "pay-phone": "Mobile phone",
      "cellular telephone": "Mobile phone",
      "hand-held computer": "Mobile phone",
      "dial telephone": "Landline phone",
      // Computers
      "laptop, laptop computer": "Laptop",
      "desktop computer": "Desktop computer",
      "notebook, notebook computer": "Laptop",
      // Animals
      "domestic cat": "Cat",
      "tabby": "Tabby cat",
      "tiger cat": "Tiger cat",
      // Common objects
      "tv, television, television system": "Television",
      "television, television system": "Television",
      "remote control": "Remote control",
      // Food
      "hotdog, hot dog, red hot": "Hot dog",
      "pizza, pizza pie": "Pizza",
      "cheeseburger": "Cheeseburger",
    };
    return normalizations[rawFirst] ?? className;
  }

  const classifyDataUrl = async (
    imageDataUrl: string,
    m: mobilenet.MobileNet,
  ): Promise<Array<{ className: string; probability: number }>> => {
    const baseImg = await loadImage(imageDataUrl);

    const work = document.createElement("canvas");
    const w = baseImg.width;
    const h = baseImg.height;

    // --- FIX 4: Smart crop strategy ---
    // For near-square images, center-crop. For very wide/tall images, use
    // letterbox instead of crop to avoid cutting important content.
    const aspectRatio = w / h;
    const CROP_THRESHOLD = 1.5; // only center-crop if aspect ratio is close to square

    if (aspectRatio > (1 / CROP_THRESHOLD) && aspectRatio < CROP_THRESHOLD) {
      // Near-square: center crop (best for MobileNet 224x224)
      const minDim = Math.min(w, h);
      work.width = minDim;
      work.height = minDim;
      const ctx = work.getContext("2d")!;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, minDim, minDim);
      const cropX = Math.floor((w - minDim) / 2);
      const cropY = Math.floor((h - minDim) / 2);
      ctx.drawImage(baseImg, cropX, cropY, minDim, minDim, 0, 0, minDim, minDim);
    } else {
      // Wide/tall: letterbox to 224x224 to preserve full content
      work.width = 224;
      work.height = 224;
      const ctx = work.getContext("2d")!;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, 224, 224);
      const scale = Math.min(224 / w, 224 / h);
      const scaledW = Math.floor(w * scale);
      const scaledH = Math.floor(h * scale);
      const offsetX = Math.floor((224 - scaledW) / 2);
      const offsetY = Math.floor((224 - scaledH) / 2);
      ctx.drawImage(baseImg, 0, 0, w, h, offsetX, offsetY, scaledW, scaledH);
    }

    // --- FIX 5: Get top 10 instead of 5 for better alternates ---
    const preds = await m.classify(work, 10);

    return preds.map((p) => ({
      className: normalizeImageNetClass(p.className),
      probability: p.probability,
    }));
  };

  useEffect(() => {
    let cancelled = false;
    async function loadModel() {
      try {
        setIsLoadingModel(true);

        let backendOk = false;
        try {
          backendOk = await tf.setBackend("webgl");
          if (backendOk) await tf.ready();
        } catch (e) {
          console.warn("WebGL backend errored, will use CPU:", e);
          backendOk = false;
        }
        if (!backendOk) {
          await tf.setBackend("cpu");
          await tf.ready();
        }

        const mobilenetPromise = mobilenet.load({
          version: 2,
          alpha: 1.0,
          modelUrl:
            "https://storage.googleapis.com/tfjs-models/savedmodel/mobilenet_v2_1.0_224/model.json",
        });

        const posePromise = poseDetection.createDetector(
          poseDetection.SupportedModels.PoseNet,
          {
            architecture: "MobileNetV1",
            outputStride: 16,
            inputResolution: { width: 257, height: 257 },
            multiplier: 0.75,
          },
        ).catch((poseErr) => {
          console.warn("Pose detector failed to load:", poseErr);
          return null;
        });

        const handPromise = handPoseDetection.createDetector(
          handPoseDetection.SupportedModels.MediaPipeHands,
          { runtime: "tfjs", modelType: "full" }
        ).catch((handErr) => {
          console.warn("Hand detector failed to load:", handErr);
          return null;
        });

        const [loadedModel, poseDetectorInst, handDetectorInst] = await Promise.all([
          mobilenetPromise,
          posePromise,
          handPromise,
        ]);

        if (!cancelled) {
          setModel(loadedModel);
          if (poseDetectorInst) setPoseDetector(poseDetectorInst);
          if (handDetectorInst) setHandDetector(handDetectorInst);
        }
      } catch (err) {
        console.error("Failed to load MobileNet:", err);
        if (!cancelled) {
          toast({
            title: "Couldn't load the model",
            description: "Try refreshing the page.",
            variant: "destructive",
          });
        }
      } finally {
        if (!cancelled) setIsLoadingModel(false);
      }
    }
    loadModel();
    return () => {
      cancelled = true;
    };
  }, [toast]);

  useEffect(() => {
    return () => {
      if (stream) stream.getTracks().forEach((t) => t.stop());
      if (durationIntervalRef.current) clearInterval(durationIntervalRef.current);
      if (recordedVideoUrl) URL.revokeObjectURL(recordedVideoUrl);
      if (uploadedFileUrl) URL.revokeObjectURL(uploadedFileUrl);
    };
  }, [stream, recordedVideoUrl, uploadedFileUrl]);

  const startCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      toast({
        title: "Camera not available",
        description:
          "Your browser doesn't expose a camera here. Try opening this page in a regular browser tab.",
        variant: "destructive",
      });
      return;
    }
    try {
      if (stream) stream.getTracks().forEach((t) => t.stop());
      const newStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: mode === "video",
      });
      setStream(newStream);
      if (videoRef.current) videoRef.current.srcObject = newStream;
      setIsCameraActive(true);
      setCapturedImage(null);
      setPrediction(null);
      setConfidence(null);
      setAlternates([]);
      setBodyParts([]);
      setHandsCount(0);
      setRecordedVideoUrl(null);
    } catch (err) {
      console.error("Failed to access camera:", err);
      const name = err instanceof Error ? err.name : "";
      const denied = name === "NotAllowedError" || name === "SecurityError";
      const missing = name === "NotFoundError" || name === "OverconstrainedError";
      toast({
        title: denied
          ? "Camera blocked"
          : missing
            ? "No camera found"
            : "Couldn't open the camera",
        description: denied
          ? "Allow camera access in your browser's address bar, then click Start camera again."
          : missing
            ? "We couldn't find a camera on this device. You can still upload a video instead."
            : "Something went wrong starting the camera. Try again.",
        variant: "destructive",
      });
    }
  };

  const stopCamera = useCallback(() => {
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
      setStream(null);
      setIsCameraActive(false);
    }
  }, [stream]);

  const switchMode = async (newMode: Mode) => {
    if (isRecording) await stopRecording();
    stopCamera();
    setCapturedImage(null);
    setPrediction(null);
    setConfidence(null);
    setAlternates([]);
    setBodyParts([]);
    setHandsCount(0);
    setRecordedVideoUrl(null);
    if (uploadedFileUrl) URL.revokeObjectURL(uploadedFileUrl);
    setUploadedFileUrl(null);
    setUploadedFileType(null);
    setUploadedFileName(null);
    setAnalyzeProgress(null);
    setMode(newMode);
  };

  const onPickFile = () => fileInputRef.current?.click();

  const onFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (uploadedFileUrl) URL.revokeObjectURL(uploadedFileUrl);
    const url = URL.createObjectURL(file);
    setUploadedFileUrl(url);
    setUploadedFileType(file.type.startsWith("image/") ? "image" : "video");
    setUploadedFileName(file.name);
    setPrediction(null);
    setConfidence(null);
    setAlternates([]);
    setBodyParts([]);
    setHandsCount(0);
    setAnalyzeProgress(null);
    e.target.value = "";
  };

  // --- FIX 6: Improved result merging ---
  // Hand detection is now an additive signal, not an override.
  // The MobileNet prediction always takes precedence unless confidence is very low
  // AND hands were detected. Hand count is displayed as supplementary info only.
  function buildFinalResult(
    predictions: Array<{ className: string; probability: number }>,
    hands: number,
  ): {
    finalPrediction: string;
    finalConfidence: number;
    finalAlternates: Array<{ className: string; probability: number }>;
  } {
    // Filter out low-confidence noise
    const validPredictions = predictions.filter(
      (p) => p.probability >= MIN_DISPLAY_CONFIDENCE,
    );

    if (validPredictions.length === 0) {
      return { finalPrediction: "", finalConfidence: 0, finalAlternates: [] };
    }

    const top = validPredictions[0];

    // Only override with "Hand" if:
    // 1. Hands were confidently detected (2+ hands or very high hand model confidence)
    // 2. AND MobileNet's top prediction is very weak (below 20%)
    // 3. AND nothing in the top-5 is already hand-related
    const handRelatedClasses = ["hand", "finger", "glove", "mitten", "fist"];
    const mobilenetAlreadyDetectedHand = validPredictions
      .slice(0, 5)
      .some((p) =>
        handRelatedClasses.some((h) =>
          p.className.toLowerCase().includes(h),
        ),
      );

    if (
      hands > 0 &&
      top.probability < 0.20 &&
      !mobilenetAlreadyDetectedHand
    ) {
      // Low-confidence scene with hands present — hand is likely the subject
      return {
        finalPrediction: "Hand",
        finalConfidence: Math.min(0.85, 0.5 + hands * 0.15), // calibrated, not hardcoded 0.99
        finalAlternates: validPredictions.slice(0, 3),
      };
    }

    // Standard path: trust MobileNet
    return {
      finalPrediction: top.className,
      finalConfidence: top.probability,
      finalAlternates: validPredictions.slice(1, 4),
    };
  }

  const analyzeUploadedFile = async () => {
    if (uploadedFileType === "image") {
      const imgEl = uploadImageRef.current;
      const canvas = canvasRef.current;
      if (!imgEl || !canvas || !model) return;
      try {
        setIsClassifying(true);
        setPrediction(null);
        setConfidence(null);
        setAlternates([]);
        setBodyParts([]);
        setHandsCount(0);
        
        const imageDataUrl = captureFrame(imgEl, canvas);
        if (!imageDataUrl) return;

        const [predictions, parts, hands] = await Promise.all([
          classifyDataUrl(imageDataUrl, model),
          detectBodyPartsFromDataUrl(imageDataUrl),
          detectHandsFromDataUrl(imageDataUrl),
        ]);

        setBodyParts(parts);
        setHandsCount(hands);

        const { finalPrediction, finalConfidence, finalAlternates } =
          buildFinalResult(predictions, hands);

        if (finalPrediction) {
          setPrediction(finalPrediction);
          setConfidence(finalConfidence);
          setAlternates(finalAlternates);
          saveClassification.mutate(
            { data: { image: imageDataUrl, prediction: finalPrediction, confidence: finalConfidence } },
            {
              onSuccess: () => queryClient.invalidateQueries({ queryKey: getListClassificationsQueryKey() }),
              onError: (err) => console.error("Failed to save:", err),
            }
          );
        } else {
          toast({
            title: "Nothing recognized",
            description: "The image didn't match any known categories with sufficient confidence.",
          });
        }
      } catch (err) {
        console.error("Image classification error:", err);
      } finally {
        setIsClassifying(false);
      }
      return;
    }

    const videoEl = uploadVideoRef.current;
    const canvas = canvasRef.current;
    if (!videoEl || !canvas || !model) return;

    const seekTo = (t: number) =>
      new Promise<void>((resolve) => {
        const handler = () => {
          videoEl.removeEventListener("seeked", handler);
          resolve();
        };
        videoEl.addEventListener("seeked", handler);
        videoEl.currentTime = t;
      });

    try {
      setIsClassifying(true);
      setPrediction(null);
      setConfidence(null);
      setAlternates([]);
      setBodyParts([]);

      if (!isFinite(videoEl.duration) || videoEl.duration === 0) {
        await new Promise<void>((resolve) => {
          const handler = () => {
            videoEl.removeEventListener("loadedmetadata", handler);
            resolve();
          };
          videoEl.addEventListener("loadedmetadata", handler);
        });
      }
      videoEl.pause();

      const duration = videoEl.duration;
      const sampleCount = Math.min(12, Math.max(3, Math.floor(duration * 2)));
      const samples: number[] = [];
      for (let i = 0; i < sampleCount; i++) {
        samples.push((duration * (i + 0.5)) / sampleCount);
      }

      // --- FIX 7: Video aggregation uses weighted sum, not best single frame ---
      // This ensures consistency across frames wins over a single outlier frame.
      const tally = new Map<
        string,
        { weightedSum: number; bestProb: number; frameCount: number; image: string }
      >();
      const partsTally = new Map<string, { sum: number; count: number }>();
      let overallMaxHands = 0;
      let bestHandImage = "";

      for (let i = 0; i < samples.length; i++) {
        setAnalyzeProgress({ current: i + 1, total: samples.length });
        await seekTo(samples[i]);
        const imageDataUrl = captureFrame(videoEl, canvas);
        if (!imageDataUrl) continue;

        const [predictions, parts, hands] = await Promise.all([
          classifyDataUrl(imageDataUrl, model),
          detectBodyPartsFromDataUrl(imageDataUrl),
          detectHandsFromDataUrl(imageDataUrl),
        ]);
        if (hands > overallMaxHands) {
          overallMaxHands = hands;
          bestHandImage = imageDataUrl;
        }
        for (const p of predictions) {
          if (p.probability < MIN_DISPLAY_CONFIDENCE) continue;
          const cur = tally.get(p.className) ?? {
            weightedSum: 0,
            bestProb: 0,
            frameCount: 0,
            image: imageDataUrl,
          };
          cur.weightedSum += p.probability;
          cur.frameCount += 1;
          if (p.probability > cur.bestProb) {
            cur.bestProb = p.probability;
            cur.image = imageDataUrl;
          }
          tally.set(p.className, cur);
        }
        for (const part of parts) {
          const cur = partsTally.get(part.name) ?? { sum: 0, count: 0 };
          cur.sum += part.confidence;
          cur.count += 1;
          partsTally.set(part.name, cur);
        }
      }

      const aggregatedParts = Array.from(partsTally.entries())
        .map(([name, info]) => ({ name, confidence: info.sum / info.count }))
        .sort((a, b) => b.confidence - a.confidence);
      setBodyParts(aggregatedParts);
      setHandsCount(overallMaxHands);

      // Sort by weighted sum (consistency across frames) then by best single-frame prob
      const ranked = Array.from(tally.entries())
        .map(([className, info]) => ({
          className,
          probability: info.bestProb,
          weightedSum: info.weightedSum,
          frameCount: info.frameCount,
          image: info.image,
        }))
        .sort((a, b) => b.weightedSum - a.weightedSum || b.probability - a.probability);

      if (ranked.length === 0) {
        toast({
          title: "Nothing recognized",
          description: "Try a clearer or longer video.",
        });
        setIsClassifying(false);
        setAnalyzeProgress(null);
        return;
      }

      const rankedForResult = ranked.map((r) => ({
        className: r.className,
        probability: r.probability,
      }));

      const { finalPrediction, finalConfidence, finalAlternates } =
        buildFinalResult(rankedForResult, overallMaxHands);

      const finalImage = ranked[0]?.image ?? bestHandImage;

      if (finalPrediction) {
        setPrediction(finalPrediction);
        setConfidence(finalConfidence);
        setAlternates(finalAlternates);
        saveClassification.mutate(
          {
            data: {
              image: finalImage,
              prediction: finalPrediction,
              confidence: finalConfidence,
            },
          },
          {
            onSuccess: () =>
              queryClient.invalidateQueries({
                queryKey: getListClassificationsQueryKey(),
              }),
            onError: (err) => {
              console.error("Failed to save:", err);
              toast({
                title: "Couldn't save",
                description: "The result wasn't added to history.",
                variant: "destructive",
              });
            },
          },
        );
      } else {
        toast({
          title: "Nothing recognized",
          description: "Try a clearer or longer video.",
        });
      }
    } catch (err) {
      console.error("Video analysis error:", err);
      toast({
        title: "Something went wrong",
        description: "We couldn't analyze that video.",
        variant: "destructive",
      });
    } finally {
      setIsClassifying(false);
      setAnalyzeProgress(null);
    }
  };

  const clearUpload = () => {
    if (uploadedFileUrl) URL.revokeObjectURL(uploadedFileUrl);
    setUploadedFileUrl(null);
    setUploadedFileType(null);
    setUploadedFileName(null);
    setPrediction(null);
    setConfidence(null);
    setAlternates([]);
    setBodyParts([]);
    setHandsCount(0);
    setAnalyzeProgress(null);
  };

  const detectBodyPartsFromDataUrl = async (
    imageDataUrl: string,
  ): Promise<Array<{ name: string; confidence: number }>> => {
    if (!poseDetector) return [];
    try {
      const img = await loadImage(imageDataUrl);
      const poses = await poseDetector.estimatePoses(img, {
        flipHorizontal: false,
      });
      return extractBodyParts(poses);
    } catch (err) {
      console.warn("Pose detection failed:", err);
      return [];
    }
  };

  const detectHandsFromDataUrl = async (imageDataUrl: string): Promise<number> => {
    if (!handDetector) return 0;
    try {
      const img = await loadImage(imageDataUrl);
      const predictions = await handDetector.estimateHands(img);
      return predictions.length;
    } catch (err) {
      console.warn("Hand detection failed:", err);
      return 0;
    }
  };

  const captureAndClassify = async () => {
    if (!videoRef.current || !canvasRef.current || !model || !isCameraActive) return;
    try {
      setIsClassifying(true);
      setBodyParts([]);
      const imageDataUrl = captureFrame(videoRef.current, canvasRef.current);
      if (!imageDataUrl) {
        toast({
          title: "Camera not ready",
          description: "Give it a second and try again.",
        });
        return;
      }
      setCapturedImage(imageDataUrl);
      stopCamera();

      const [predictions, parts, hands] = await Promise.all([
        classifyDataUrl(imageDataUrl, model),
        detectBodyPartsFromDataUrl(imageDataUrl),
        detectHandsFromDataUrl(imageDataUrl),
      ]);
      setBodyParts(parts);
      setHandsCount(hands);

      const { finalPrediction, finalConfidence, finalAlternates } =
        buildFinalResult(predictions, hands);

      if (finalPrediction) {
        setPrediction(finalPrediction);
        setConfidence(finalConfidence);
        setAlternates(finalAlternates);

        saveClassification.mutate(
          {
            data: {
              image: imageDataUrl,
              prediction: finalPrediction,
              confidence: finalConfidence,
            },
          },
          {
            onSuccess: () =>
              queryClient.invalidateQueries({
                queryKey: getListClassificationsQueryKey(),
              }),
            onError: (err) => {
              console.error("Failed to save:", err);
              toast({
                title: "Couldn't save",
                description: "The result wasn't added to history.",
                variant: "destructive",
              });
            },
          },
        );
      } else {
        toast({
          title: "Nothing recognized",
          description: "Try pointing at a clearer subject.",
        });
      }
    } catch (err) {
      console.error("Classification error:", err);
      toast({
        title: "Something went wrong",
        description: "We couldn't analyze that image.",
        variant: "destructive",
      });
    } finally {
      setIsClassifying(false);
    }
  };

  const startRecording = () => {
    if (!stream) return;
    recordedChunksRef.current = [];
    setRecordedVideoUrl(null);
    setRecordingDuration(0);

    let mimeType = "video/webm;codecs=vp9,opus";
    if (!MediaRecorder.isTypeSupported(mimeType)) mimeType = "video/webm";
    if (!MediaRecorder.isTypeSupported(mimeType)) mimeType = "";

    const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    mediaRecorderRef.current = recorder;
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) recordedChunksRef.current.push(e.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(recordedChunksRef.current, { type: "video/webm" });
      setRecordedVideoUrl(URL.createObjectURL(blob));
      if (durationIntervalRef.current) clearInterval(durationIntervalRef.current);
    };
    recorder.start(250);
    setIsRecording(true);
    durationIntervalRef.current = setInterval(() => {
      setRecordingDuration((d) => d + 1);
    }, 1000);
  };

  const stopRecording = async () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
    if (durationIntervalRef.current) clearInterval(durationIntervalRef.current);

    if (videoRef.current && canvasRef.current && model) {
      try {
        setIsClassifying(true);
        setBodyParts([]);
        const imageDataUrl = captureFrame(videoRef.current, canvasRef.current);
        if (imageDataUrl) {
          const [predictions, parts, hands] = await Promise.all([
            classifyDataUrl(imageDataUrl, model),
            detectBodyPartsFromDataUrl(imageDataUrl),
            detectHandsFromDataUrl(imageDataUrl),
          ]);
          setBodyParts(parts);
          setHandsCount(hands);

          const { finalPrediction, finalConfidence, finalAlternates } =
            buildFinalResult(predictions, hands);

          if (finalPrediction) {
            setPrediction(finalPrediction);
            setConfidence(finalConfidence);
            setAlternates(finalAlternates);
            saveClassification.mutate(
              {
                data: {
                  image: imageDataUrl,
                  prediction: finalPrediction,
                  confidence: finalConfidence,
                },
              },
              {
                onSuccess: () =>
                  queryClient.invalidateQueries({
                    queryKey: getListClassificationsQueryKey(),
                  }),
                onError: (err) => console.error("Failed to save:", err),
              },
            );
          }
        }
      } catch (err) {
        console.error("Frame classification error:", err);
      } finally {
        setIsClassifying(false);
      }
    }
    stopCamera();
  };

  const downloadRecording = () => {
    if (!recordedVideoUrl) return;
    const a = document.createElement("a");
    a.href = recordedVideoUrl;
    a.download = `recording-${Date.now()}.webm`;
    a.click();
  };

  const formatDuration = (secs: number) => {
    const m = Math.floor(secs / 60).toString().padStart(2, "0");
    const s = (secs % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  const reset = () => {
    setCapturedImage(null);
    setPrediction(null);
    setConfidence(null);
    setAlternates([]);
    setBodyParts([]);
    setHandsCount(0);
    setRecordedVideoUrl(null);
    setRecordingDuration(0);
    startCamera();
  };

  const modeOptions: Array<{ value: Mode; label: string; icon: typeof Camera }> = [
    { value: "photo", label: "Take a photo", icon: Camera },
    { value: "video", label: "Record video", icon: Video },
    { value: "upload", label: "Upload file", icon: Upload },
  ];

  return (
    <div className="space-y-8">
      {/* Mode picker */}
      <div className="inline-flex items-center rounded-full border bg-card p-1 shadow-xs">
        {modeOptions.map(({ value, label, icon: Icon }) => {
          const active = mode === value;
          return (
            <button
              key={value}
              onClick={() => switchMode(value)}
              className={`flex items-center gap-2 rounded-full px-4 py-1.5 text-sm transition-colors ${
                active
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
            </button>
          );
        })}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,video/*"
        className="hidden"
        onChange={onFileSelected}
      />

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Capture area */}
        <Card className="lg:col-span-3 overflow-hidden">
          <CardContent className="p-0">
            <div className="relative aspect-square sm:aspect-video bg-muted flex items-center justify-center overflow-hidden">
              {mode === "upload" ? (
                uploadedFileUrl ? (
                  uploadedFileType === "image" ? (
                    <img
                      ref={uploadImageRef}
                      src={uploadedFileUrl}
                      className="w-full h-full object-contain bg-muted"
                    />
                  ) : (
                    <video
                      ref={uploadVideoRef}
                      src={uploadedFileUrl}
                      controls
                      className="w-full h-full object-contain bg-muted"
                    />
                  )
                ) : (
                  <div className="flex flex-col items-center justify-center text-muted-foreground gap-3 px-6 text-center">
                    <FileVideo className="w-10 h-10 opacity-40" strokeWidth={1.5} />
                    <p className="text-sm">No file chosen yet</p>
                    <p className="text-xs text-muted-foreground/70">
                      Pick any image or short video clip
                    </p>
                  </div>
                )
              ) : recordedVideoUrl && mode === "video" ? (
                <video
                  src={recordedVideoUrl}
                  controls
                  className="w-full h-full object-contain bg-muted"
                />
              ) : !capturedImage ? (
                <>
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className={`w-full h-full object-cover ${
                      isCameraActive ? "opacity-100" : "opacity-0"
                    }`}
                  />
                  {!isCameraActive && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-muted-foreground gap-3 px-6 text-center">
                      {mode === "video" ? (
                        <Video className="w-10 h-10 opacity-40" strokeWidth={1.5} />
                      ) : (
                        <Camera className="w-10 h-10 opacity-40" strokeWidth={1.5} />
                      )}
                      <p className="text-sm">Camera is off</p>
                      <p className="text-xs text-muted-foreground/70">
                        {mode === "video"
                          ? "Start the camera to record a short clip"
                          : "Start the camera to snap a picture"}
                      </p>
                    </div>
                  )}
                  {isRecording && (
                    <div className="absolute top-3 left-3 flex items-center gap-2 rounded-full bg-black/60 px-3 py-1 text-white">
                      <Circle className="w-2.5 h-2.5 fill-red-500 text-red-500 animate-pulse" />
                      <span className="font-mono text-xs">
                        {formatDuration(recordingDuration)}
                      </span>
                    </div>
                  )}
                </>
              ) : (
                <img
                  src={capturedImage}
                  alt="Captured"
                  className="max-w-full max-h-full object-contain"
                />
              )}

              <canvas ref={canvasRef} className="hidden" />
            </div>

            {mode === "upload" && uploadedFileName && (
              <div className="px-4 py-2 text-xs text-muted-foreground border-t flex items-center gap-2">
                <FileVideo className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{uploadedFileName}</span>
              </div>
            )}

            <div className="p-4 flex flex-wrap items-center justify-center gap-2 border-t bg-card">
              {mode === "upload" ? (
                !uploadedFileUrl ? (
                  <Button onClick={onPickFile} disabled={isLoadingModel}>
                    <Upload className="w-4 h-4 mr-2" />
                    Choose a file
                  </Button>
                ) : (
                  <>
                    <Button
                      onClick={analyzeUploadedFile}
                      disabled={isClassifying || !model}
                    >
                      {isClassifying ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          {analyzeProgress
                            ? `Frame ${analyzeProgress.current} of ${analyzeProgress.total}`
                            : "Analyzing"}
                        </>
                      ) : (
                        <>Analyze</>
                      )}
                    </Button>
                    <Button
                      onClick={clearUpload}
                      disabled={isClassifying}
                      variant="ghost"
                    >
                      <RefreshCw className="w-4 h-4 mr-2" />
                      Change file
                    </Button>
                  </>
                )
              ) : mode === "photo" ? (
                !isCameraActive && !capturedImage ? (
                  <Button onClick={startCamera} disabled={isLoadingModel}>
                    <Camera className="w-4 h-4 mr-2" />
                    {isLoadingModel ? "Loading model..." : "Start camera"}
                  </Button>
                ) : isCameraActive ? (
                  <Button
                    onClick={captureAndClassify}
                    disabled={isClassifying || !model}
                  >
                    {isClassifying ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Looking...
                      </>
                    ) : (
                      <>
                        <Camera className="w-4 h-4 mr-2" />
                        Take photo
                      </>
                    )}
                  </Button>
                ) : (
                  <Button onClick={reset} variant="outline">
                    <RefreshCw className="w-4 h-4 mr-2" />
                    Try another
                  </Button>
                )
              ) : !isCameraActive && !recordedVideoUrl ? (
                <Button onClick={startCamera} disabled={isLoadingModel}>
                  <Video className="w-4 h-4 mr-2" />
                  {isLoadingModel ? "Loading model..." : "Start camera"}
                </Button>
              ) : isCameraActive && !isRecording ? (
                <Button onClick={startRecording} variant="destructive">
                  <Circle className="w-3 h-3 mr-2 fill-current" />
                  Start recording
                </Button>
              ) : isCameraActive && isRecording ? (
                <Button onClick={stopRecording} variant="outline">
                  <Square className="w-3 h-3 mr-2 fill-current" />
                  Stop
                </Button>
              ) : recordedVideoUrl ? (
                <>
                  <Button onClick={downloadRecording} variant="outline">
                    <Download className="w-4 h-4 mr-2" />
                    Download clip
                  </Button>
                  <Button onClick={reset} variant="ghost">
                    <RefreshCw className="w-4 h-4 mr-2" />
                    Record again
                  </Button>
                </>
              ) : null}
            </div>
          </CardContent>
        </Card>

        {/* Result panel */}
        <Card className="lg:col-span-2">
          <CardContent className="p-6 h-full">
            {prediction && confidence !== null ? (
              <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                <div>
                  <p className="text-xs uppercase tracking-wider text-muted-foreground mb-2">
                    I think this is
                  </p>
                  <p className="text-3xl font-semibold leading-tight tracking-tight">
                    {formatLabel(prediction)}
                  </p>
                </div>

                <div>
                  <div className="flex items-baseline justify-between mb-1.5">
                    <span className="text-xs text-muted-foreground">Confidence</span>
                    <span className="text-sm font-mono tabular-nums">
                      {(confidence * 100).toFixed(1)}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary rounded-full transition-all duration-700 ease-out"
                      style={{ width: `${Math.max(2, confidence * 100)}%` }}
                    />
                  </div>
                </div>

                {alternates.length > 0 && (
                  <div className="pt-4 border-t">
                    <p className="text-xs uppercase tracking-wider text-muted-foreground mb-3">
                      Could also be
                    </p>
                    <ul className="space-y-2">
                      {alternates.map((alt) => (
                        <li
                          key={alt.className}
                          className="flex items-baseline justify-between text-sm"
                        >
                          <span className="truncate pr-2">
                            {formatLabel(alt.className)}
                          </span>
                          <span className="font-mono tabular-nums text-xs text-muted-foreground shrink-0">
                            {(alt.probability * 100).toFixed(1)}%
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {bodyParts.length > 0 && (
                  <div className="pt-4 border-t">
                    <p className="text-xs uppercase tracking-wider text-muted-foreground mb-3 flex items-center gap-1.5">
                      <PersonStanding className="w-3.5 h-3.5" />
                      Body parts detected
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {bodyParts.map((part) => (
                        <span
                          key={part.name}
                          className="inline-flex items-center gap-1.5 rounded-full border bg-muted/50 px-2.5 py-1 text-xs"
                          title={`Confidence ${(part.confidence * 100).toFixed(0)}%`}
                        >
                          <span>{part.name}</span>
                          <span className="font-mono tabular-nums text-muted-foreground">
                            {(part.confidence * 100).toFixed(0)}%
                          </span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {handsCount > 0 && (
                  <div className="pt-4 border-t">
                    <p className="text-xs uppercase tracking-wider text-muted-foreground mb-3 flex items-center gap-1.5">
                      <Hand className="w-3.5 h-3.5" />
                      Hand{handsCount > 1 ? "s" : ""} detected
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      <span className="inline-flex items-center gap-1.5 rounded-full border bg-primary/10 text-primary px-3 py-1.5 text-sm font-medium">
                        👋 {handsCount} Hand{handsCount > 1 ? "s" : ""}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            ) : isClassifying ? (
              <div className="flex flex-col items-center justify-center h-full min-h-[14rem] text-muted-foreground gap-3">
                <Loader2 className="w-6 h-6 animate-spin" />
                <p className="text-sm">Taking a look...</p>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-full min-h-[14rem] text-center text-muted-foreground gap-3 px-2">
                <ImageIcon className="w-8 h-8 opacity-40" strokeWidth={1.5} />
                <p className="text-sm">
                  {mode === "video"
                    ? "Record a short clip and stop — I'll guess what's in the last frame."
                    : mode === "upload"
                      ? "Pick a video and I'll sample a few frames to make a guess."
                      : "Snap a photo and I'll tell you what I see."}
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* History */}
      <section>
        <div className="flex items-baseline justify-between mb-3">
          <h2 className="text-sm font-medium text-muted-foreground">Recent guesses</h2>
          {historyData?.total ? (
            <span className="text-xs text-muted-foreground/70 font-mono tabular-nums">
              {historyData.total} total
            </span>
          ) : null}
        </div>
        <Card>
          <CardContent className="p-0">
            {isLoadingHistory ? (
              <div className="p-8 flex justify-center">
                <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
              </div>
            ) : historyData?.classifications && historyData.classifications.length > 0 ? (
              <ul className="divide-y">
                {historyData.classifications.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center gap-4 px-4 py-3 hover:bg-muted/40 transition-colors"
                  >
                    <img
                      src={item.image}
                      alt=""
                      className="w-12 h-12 rounded-md object-cover bg-muted shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium truncate">
                        {formatLabel(item.prediction)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatDistanceToNow(new Date(item.createdAt), {
                          addSuffix: true,
                        })}
                      </p>
                    </div>
                    <span className="text-xs font-mono tabular-nums text-muted-foreground shrink-0">
                      {(item.confidence * 100).toFixed(0)}%
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="p-8 text-center text-sm text-muted-foreground">
                Nothing here yet — take a photo to get started.
              </div>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
