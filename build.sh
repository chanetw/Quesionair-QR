#!/bin/bash
# ============================================
# build.sh — สร้าง Docker Image แบบ Multi-Platform
# รองรับ: linux/amd64 (x86 servers) + linux/arm64 (Apple Silicon / ARM servers)
# เวอร์ชัน: 2.3.2
#
# วิธีใช้:
#   ./build.sh           → build local เฉพาะ platform ปัจจุบัน (ทดสอบ)
#   ./build.sh --push    → build multi-platform แล้ว push ไป Docker Hub
#   ./build.sh --save    → build multi-platform แล้ว save เป็นไฟล์ .tar.gz
# ============================================

set -e  # หยุดทันทีถ้ามี error

# ─────────────── ตั้งค่าตัวแปร ───────────────
IMAGE_LOCAL="questionair-app"        # ชื่อสำหรับ local (ไม่มี registry prefix)
IMAGE_REMOTE="chanetw/questionair-app"  # ชื่อสำหรับ Docker Hub (ถ้าต้องการ push)
VERSION="2.3.2"
PLATFORMS="linux/amd64,linux/arm64"
BUILDER_NAME="questionair-multiplatform-builder"

# ─────────────── รับ argument ───────────────
MODE="${1:-}"  # ค่าว่าง = local, --push = push to registry, --save = save tar

echo ""
echo "╔══════════════════════════════════════╗"
echo "║  Build Questionair QR — v${VERSION}    ║"
echo "║  Platforms: amd64 + arm64            ║"
echo "╚══════════════════════════════════════╝"
echo ""

# ─────────────── สร้าง Buildx Builder ───────────────
# ใช้ BuildKit + QEMU สำหรับ cross-platform build
echo "🔧 ตั้งค่า Docker Buildx builder..."
if ! docker buildx inspect "${BUILDER_NAME}" &>/dev/null; then
  # สร้าง builder ใหม่ถ้ายังไม่มี
  docker buildx create \
    --name "${BUILDER_NAME}" \
    --driver docker-container \
    --driver-opt network=host \
    --use
  echo "✅ สร้าง builder ใหม่: ${BUILDER_NAME}"
else
  # ใช้ builder ที่มีอยู่แล้ว
  docker buildx use "${BUILDER_NAME}"
  echo "✅ ใช้ builder เดิม: ${BUILDER_NAME}"
fi

# BootStrap builder (โหลด QEMU emulator สำหรับ cross-compile)
docker buildx inspect --bootstrap

echo ""

# ─────────────── เลือก Mode การ Build ───────────────

if [ "${MODE}" = "--push" ]; then
  # ────────────────────────────────────────────────────
  # MODE: Push → build multi-platform แล้ว push ขึ้น Docker Hub
  # ใช้เมื่อ: ต้องการ deploy ไปทั้ง server amd64 และ arm64
  # ────────────────────────────────────────────────────
  echo "🚀 Build + Push Multi-Platform → ${IMAGE_REMOTE}:${VERSION}"
  echo "   Platforms: ${PLATFORMS}"
  echo ""

  docker buildx build \
    --platform "${PLATFORMS}" \
    --tag "${IMAGE_REMOTE}:${VERSION}" \
    --tag "${IMAGE_REMOTE}:latest" \
    --push \
    --provenance=false \
    .

  echo ""
  echo "✅ Push สำเร็จ!"
  echo "   🔗 ${IMAGE_REMOTE}:${VERSION}"
  echo "   🔗 ${IMAGE_REMOTE}:latest"

elif [ "${MODE}" = "--save" ]; then
  # ────────────────────────────────────────────────────
  # MODE: Save → build multi-platform แล้ว export เป็นไฟล์ OCI tar
  # ใช้เมื่อ: ต้องการส่ง image ไปเครื่องอื่นโดยไม่ผ่าน registry
  # วิธี load: docker load < questionair-app-2.3.2.tar.gz
  # ────────────────────────────────────────────────────
  OUTPUT_FILE="${IMAGE_LOCAL}-${VERSION}.tar"
  echo "💾 Build + Save Multi-Platform → ${OUTPUT_FILE}"
  echo "   Platforms: ${PLATFORMS}"
  echo ""

  docker buildx build \
    --platform "${PLATFORMS}" \
    --tag "${IMAGE_LOCAL}:${VERSION}" \
    --output "type=oci,dest=${OUTPUT_FILE}" \
    .

  echo ""
  echo "✅ Save สำเร็จ!"
  echo "   📦 ไฟล์: ${OUTPUT_FILE} ($(du -sh ${OUTPUT_FILE} | cut -f1))"
  echo "   📌 วิธีใช้: docker load < ${OUTPUT_FILE}"

else
  # ────────────────────────────────────────────────────
  # MODE: Local → build เฉพาะ platform ปัจจุบัน แล้ว load เข้า Docker daemon
  # ใช้เมื่อ: ทดสอบบนเครื่อง dev (Mac = arm64)
  # หมายเหตุ: --load รองรับแค่ 1 platform ได้ จึงใช้ native platform
  # ────────────────────────────────────────────────────
  NATIVE_PLATFORM="linux/$(uname -m | sed 's/x86_64/amd64/' | sed 's/aarch64/arm64/')"
  echo "🖥️  Build Local → ${IMAGE_LOCAL}:${VERSION}"
  echo "   Platform: ${NATIVE_PLATFORM} (native ของเครื่องนี้)"
  echo ""

  docker buildx build \
    --platform "${NATIVE_PLATFORM}" \
    --tag "${IMAGE_LOCAL}:${VERSION}" \
    --load \
    .

  echo ""
  echo "✅ Build สำเร็จ!"
  echo "   🖼️  Image: ${IMAGE_LOCAL}:${VERSION} (${NATIVE_PLATFORM})"
  echo ""
  echo "📌 วิธีรัน:"
  echo "   docker-compose up -d"
  echo ""
  echo "💡 ถ้าต้องการ build ทั้ง amd64 + arm64 แล้ว push:"
  echo "   ./build.sh --push"
fi

echo ""
echo "🏁 เสร็จสิ้น"
