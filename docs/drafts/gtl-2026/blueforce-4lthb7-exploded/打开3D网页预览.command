#!/bin/bash
cd "$(dirname "$0")"
PORT=8765
echo "启动 BlueForce 4LTHB7+ 3D 网页预览服务：http://localhost:${PORT}"
echo "  方案 1 (model-viewer): http://localhost:${PORT}/viewer_model_viewer.html"
echo "  方案 3 (Three.js):     http://localhost:${PORT}/viewer_threejs.html"
(sleep 1 && open "http://localhost:${PORT}/viewer_model_viewer.html" && open "http://localhost:${PORT}/viewer_threejs.html") &
python3 -m http.server ${PORT}
