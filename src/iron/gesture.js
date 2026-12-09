/**
 * Webcam hand tracking with MediaPipe Hand Landmarker, entirely in the
 * browser: frames never leave the device. The runtime (/mediapipe/wasm) and
 * model (/mediapipe/hand_landmarker.task) are self-hosted and only fetched
 * once the visitor turns hand control on.
 */
export async function startHandTracking({ video, onLandmarks, onLoading }) {
  // Ask for the camera first, so a "no" costs nothing to download.
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { width: 640, height: 480, facingMode: 'user' },
    audio: false,
  })

  let landmarker
  try {
    onLoading?.()
    const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision')
    const base = import.meta.env.BASE_URL
    const fileset = await FilesetResolver.forVisionTasks(`${base}mediapipe/wasm`)
    const options = (delegate) => ({
      baseOptions: { modelAssetPath: `${base}mediapipe/hand_landmarker.task`, delegate },
      runningMode: 'VIDEO',
      numHands: 1,
      minHandDetectionConfidence: 0.6,
      minTrackingConfidence: 0.5,
    })
    try {
      landmarker = await HandLandmarker.createFromOptions(fileset, options('GPU'))
    } catch {
      landmarker = await HandLandmarker.createFromOptions(fileset, options('CPU'))
    }

    video.srcObject = stream
    await video.play()
  } catch (err) {
    stream.getTracks().forEach((t) => t.stop())
    throw err
  }

  let raf = 0
  let lastTime = -1
  let stopped = false

  const loop = () => {
    if (stopped) return
    if (video.readyState >= 2 && video.currentTime !== lastTime) {
      lastTime = video.currentTime
      const result = landmarker.detectForVideo(video, performance.now())
      onLandmarks(result.landmarks?.[0] ?? null)
    }
    raf = requestAnimationFrame(loop)
  }
  loop()

  return function stop() {
    stopped = true
    cancelAnimationFrame(raf)
    stream.getTracks().forEach((t) => t.stop())
    video.srcObject = null
    landmarker.close()
    onLandmarks(null)
  }
}
