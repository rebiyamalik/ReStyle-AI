"""Run FASHN VTON for ReStyle on this computer, without a hosted GPU quota."""

import argparse
from io import BytesIO
from threading import Lock

import torch
import uvicorn
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import JSONResponse, Response
from fashn_vton import TryOnPipeline
from fashn_vton.preprocessing.transforms import ResizePad
from PIL import Image, ImageOps
from starlette.middleware.cors import CORSMiddleware

MAX_PHOTO_BYTES = 8 * 1024 * 1024
ALLOWED_ORIGINS = [
    "https://restyle-ai-gamma.vercel.app",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]
FORMATS = ("JPEG", "PNG", "WEBP")


def read_photo(upload):
    data = upload.file.read(MAX_PHOTO_BYTES + 1)
    if not data or len(data) > MAX_PHOTO_BYTES:
        raise HTTPException(400, "Use an image up to 8 MB.")
    try:
        with Image.open(BytesIO(data), formats=FORMATS) as image:
            if image.width * image.height > 20_000_000:
                raise HTTPException(400, "Use a photo smaller than 20 megapixels.")
            return ImageOps.exif_transpose(image).convert("RGB")
    except (OSError, Image.DecompressionBombError, ValueError):
        raise HTTPException(400, "Use a readable JPG, PNG or WebP image.") from None


def make_app(pipeline, steps):
    app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=ALLOWED_ORIGINS,
        allow_methods=["GET", "POST"],
        allow_headers=["x-restyle-local"],
        allow_private_network=True,
    )
    inference_lock = Lock()

    @app.middleware("http")
    async def check_request(request, call_next):
        if request.method == "POST":
            if request.headers.get("origin") not in ALLOWED_ORIGINS or request.headers.get("x-restyle-local") != "1":
                return JSONResponse({"detail": "Request origin is not allowed."}, status_code=403)
            length = request.headers.get("content-length", "")
            if not length.isdecimal() or int(length) > 2 * MAX_PHOTO_BYTES + 16384:
                return JSONResponse({"detail": "Both photos must be up to 8 MB each."}, status_code=413)
        return await call_next(request)

    @app.get("/health")
    def health():
        return {"model": "fashn-vton-1.5", "device": pipeline.device.type, "busy": inference_lock.locked()}

    @app.post("/try-on")
    def generate(
        person: UploadFile = File(),
        garment: UploadFile = File(),
        photo_type: str = Form(),
    ):
        if photo_type not in {"flat-lay", "model"}:
            raise HTTPException(400, "Choose a valid garment photo type.")
        if not inference_lock.acquire(blocking=False):
            raise HTTPException(409, "This computer is already generating an image. Try again when it finishes.")
        try:
            result = pipeline(
                person_image=read_photo(person),
                garment_image=read_photo(garment),
                category="tops",
                garment_photo_type=photo_type,
                num_timesteps=steps,
                seed=42,
                segmentation_free=True,
            )
            output = BytesIO()
            result.images[0].save(output, format="WEBP", quality=95)
            return Response(output.getvalue(), media_type="image/webp", headers={"Cache-Control": "no-store"})
        finally:
            inference_lock.release()

    return app


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--weights", required=True)
    parser.add_argument("--device", choices=["cpu", "cuda"])
    parser.add_argument("--threads", type=int, default=4)
    parser.add_argument("--steps", type=int, choices=range(16, 51), metavar="16..50")
    parser.add_argument("--cpu-full-resolution", action="store_true")
    args = parser.parse_args()
    torch.set_num_threads(args.threads)
    pipeline = TryOnPipeline(weights_dir=args.weights, device=args.device)
    if pipeline.device.type == "cpu" and not args.cpu_full_resolution:
        # Smaller patch grids reduce CPU sampling cost while keeping the model and weights unchanged.
        pipeline.tryon_model.input_shape = (432, 288)
        pipeline.resize_pad_fn = ResizePad((288, 432), backend="opencv")
    steps = args.steps or (16 if pipeline.device.type == "cpu" else 28)
    uvicorn.run(make_app(pipeline, steps), host="127.0.0.1", port=7865)


if __name__ == "__main__":
    main()
