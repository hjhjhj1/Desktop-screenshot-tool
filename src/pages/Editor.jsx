import React, { useState, useEffect, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'

const TOOLS = {
  SELECT: 'select',
  RECTANGLE: 'rectangle',
  ARROW: 'arrow',
  TEXT: 'text',
  MOSAIC: 'mosaic',
  CROP: 'crop',
}

function Editor({ initialImage, onImageUsed }) {
  const navigate = useNavigate()
  const [currentTool, setCurrentTool] = useState(TOOLS.RECTANGLE)
  const [strokeColor, setStrokeColor] = useState('#e74c3c')
  const [strokeWidth, setStrokeWidth] = useState(3)
  const [fontSize, setFontSize] = useState(16)
  const [isDrawing, setIsDrawing] = useState(false)
  const [startPos, setStartPos] = useState(null)
  const [currentPos, setCurrentPos] = useState(null)
  const [shapes, setShapes] = useState([])
  const [tempShape, setTempShape] = useState(null)
  const [textInput, setTextInput] = useState('')
  const [showTextInput, setShowTextInput] = useState(false)
  const [textInputPos, setTextInputPos] = useState({ x: 0, y: 0 })
  const [mosaicSelection, setMosaicSelection] = useState(null)
  const [cropSelection, setCropSelection] = useState(null)
  const [history, setHistory] = useState([])
  const [historyIndex, setHistoryIndex] = useState(-1)
  
  const canvasRef = useRef(null)
  const imageRef = useRef(null)
  const [imageLoaded, setImageLoaded] = useState(false)
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 })

  useEffect(() => {
    if (initialImage) {
      const img = new Image()
      img.onload = () => {
        imageRef.current = img
        setCanvasSize({
          width: img.width,
          height: img.height,
        })
        setImageLoaded(true)
        addToHistory()
      }
      img.src = initialImage
    }
  }, [initialImage])

  useEffect(() => {
    if (imageLoaded) {
      redrawCanvas()
    }
  }, [shapes, tempShape, imageLoaded])

  const addToHistory = () => {
    const canvas = canvasRef.current
    if (canvas) {
      const dataURL = canvas.toDataURL()
      setHistory(prev => [...prev.slice(0, historyIndex + 1), dataURL])
      setHistoryIndex(prev => prev + 1)
    }
  }

  const undo = () => {
    if (historyIndex > 0) {
      const newIndex = historyIndex - 1
      setHistoryIndex(newIndex)
      const canvas = canvasRef.current
      const ctx = canvas.getContext('2d')
      const img = new Image()
      img.onload = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        ctx.drawImage(img, 0, 0)
        setShapes([])
        setTempShape(null)
      }
      img.src = history[newIndex]
    }
  }

  const redrawCanvas = () => {
    const canvas = canvasRef.current
    if (!canvas || !imageRef.current) return

    const ctx = canvas.getContext('2d')
    
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(imageRef.current, 0, 0)

    shapes.forEach(shape => {
      drawShape(ctx, shape)
    })

    if (tempShape) {
      drawShape(ctx, tempShape)
    }
  }

  const drawShape = (ctx, shape) => {
    ctx.save()
    
    switch (shape.type) {
      case TOOLS.RECTANGLE:
        drawRectangle(ctx, shape)
        break
      case TOOLS.ARROW:
        drawArrow(ctx, shape)
        break
      case TOOLS.TEXT:
        drawText(ctx, shape)
        break
      case TOOLS.MOSAIC:
        drawMosaic(ctx, shape)
        break
      default:
        break
    }
    
    ctx.restore()
  }

  const drawRectangle = (ctx, shape) => {
    ctx.strokeStyle = shape.color
    ctx.lineWidth = shape.width
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    
    const { x, y, width, height } = shape.bounds
    ctx.strokeRect(x, y, width, height)
  }

  const drawArrow = (ctx, shape) => {
    ctx.strokeStyle = shape.color
    ctx.lineWidth = shape.width
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    
    const { startX, startY, endX, endY } = shape
    
    ctx.beginPath()
    ctx.moveTo(startX, startY)
    ctx.lineTo(endX, endY)
    ctx.stroke()
    
    const angle = Math.atan2(endY - startY, endX - startX)
    const headLength = 15
    
    ctx.beginPath()
    ctx.moveTo(endX, endY)
    ctx.lineTo(
      endX - headLength * Math.cos(angle - Math.PI / 6),
      endY - headLength * Math.sin(angle - Math.PI / 6)
    )
    ctx.lineTo(
      endX - headLength * Math.cos(angle + Math.PI / 6),
      endY - headLength * Math.sin(angle + Math.PI / 6)
    )
    ctx.closePath()
    ctx.fillStyle = shape.color
    ctx.fill()
  }

  const drawText = (ctx, shape) => {
    ctx.fillStyle = shape.color
    ctx.font = `${shape.fontSize}px Arial, sans-serif`
    ctx.textBaseline = 'top'
    
    const { x, y } = shape.position
    ctx.fillText(shape.text, x, y)
  }

  const drawMosaic = (ctx, shape) => {
    const { x, y, width, height } = shape.bounds
    const pixelSize = shape.pixelSize || 10
    
    const canvas = canvasRef.current
    const tempCanvas = document.createElement('canvas')
    const tempCtx = tempCanvas.getContext('2d')
    
    tempCanvas.width = canvas.width
    tempCanvas.height = canvas.height
    tempCtx.drawImage(canvas, 0, 0)
    
    const imageData = tempCtx.getImageData(x, y, width, height)
    const data = imageData.data
    
    for (let py = 0; py < height; py += pixelSize) {
      for (let px = 0; px < width; px += pixelSize) {
        let r = 0, g = 0, b = 0, count = 0
        
        for (let dy = 0; dy < pixelSize && py + dy < height; dy++) {
          for (let dx = 0; dx < pixelSize && px + dx < width; dx++) {
            const i = ((py + dy) * width + (px + dx)) * 4
            r += data[i]
            g += data[i + 1]
            b += data[i + 2]
            count++
          }
        }
        
        r = Math.round(r / count)
        g = Math.round(g / count)
        b = Math.round(b / count)
        
        for (let dy = 0; dy < pixelSize && py + dy < height; dy++) {
          for (let dx = 0; dx < pixelSize && px + dx < width; dx++) {
            const i = ((py + dy) * width + (px + dx)) * 4
            data[i] = r
            data[i + 1] = g
            data[i + 2] = b
          }
        }
      }
    }
    
    tempCtx.putImageData(imageData, x, y)
    ctx.drawImage(tempCanvas, 0, 0)
  }

  const getCanvasPos = (e) => {
    const canvas = canvasRef.current
    const rect = canvas.getBoundingClientRect()
    const scaleX = canvas.width / rect.width
    const scaleY = canvas.height / rect.height
    
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    }
  }

  const handleMouseDown = (e) => {
    if (currentTool === TOOLS.SELECT || !imageLoaded) return
    
    const pos = getCanvasPos(e)
    setIsDrawing(true)
    setStartPos(pos)
    setCurrentPos(pos)
    
    if (currentTool === TOOLS.TEXT) {
      setTextInputPos(pos)
      setShowTextInput(true)
    }
  }

  const handleMouseMove = (e) => {
    if (!isDrawing || currentTool === TOOLS.SELECT || currentTool === TOOLS.TEXT || !imageLoaded) return
    
    const pos = getCanvasPos(e)
    setCurrentPos(pos)
    
    if (currentTool === TOOLS.RECTANGLE || currentTool === TOOLS.MOSAIC || currentTool === TOOLS.CROP) {
      const bounds = calculateBounds(startPos, pos)
      
      if (currentTool === TOOLS.MOSAIC) {
        setMosaicSelection(bounds)
      } else if (currentTool === TOOLS.CROP) {
        setCropSelection(bounds)
      } else {
        setTempShape({
          type: currentTool,
          color: strokeColor,
          width: strokeWidth,
          bounds,
        })
      }
    } else if (currentTool === TOOLS.ARROW) {
      setTempShape({
        type: currentTool,
        color: strokeColor,
        width: strokeWidth,
        startX: startPos.x,
        startY: startPos.y,
        endX: pos.x,
        endY: pos.y,
      })
    }
  }

  const handleMouseUp = () => {
    if (!isDrawing || currentTool === TOOLS.SELECT || currentTool === TOOLS.TEXT || !imageLoaded) return
    
    setIsDrawing(false)
    
    if (currentTool === TOOLS.RECTANGLE || currentTool === TOOLS.ARROW) {
      if (tempShape) {
        setShapes(prev => [...prev, tempShape])
        setTempShape(null)
        addToHistory()
      }
    } else if (currentTool === TOOLS.MOSAIC) {
      if (mosaicSelection) {
        const canvas = canvasRef.current
        const ctx = canvas.getContext('2d')
        
        const shape = {
          type: TOOLS.MOSAIC,
          bounds: mosaicSelection,
          pixelSize: 10,
        }
        
        drawMosaic(ctx, shape)
        
        imageRef.current.src = canvas.toDataURL()
        
        setShapes(prev => [...prev, shape])
        setMosaicSelection(null)
        addToHistory()
      }
    } else if (currentTool === TOOLS.CROP) {
      if (cropSelection) {
        const canvas = canvasRef.current
        const ctx = canvas.getContext('2d')
        
        const imageData = ctx.getImageData(
          cropSelection.x,
          cropSelection.y,
          cropSelection.width,
          cropSelection.height
        )
        
        const newCanvas = document.createElement('canvas')
        const newCtx = newCanvas.getContext('2d')
        newCanvas.width = cropSelection.width
        newCanvas.height = cropSelection.height
        newCtx.putImageData(imageData, 0, 0)
        
        const newImg = new Image()
        newImg.onload = () => {
          imageRef.current = newImg
          setCanvasSize({
            width: cropSelection.width,
            height: cropSelection.height,
          })
          setShapes([])
          addToHistory()
        }
        newImg.src = newCanvas.toDataURL()
        
        setCropSelection(null)
      }
    }
  }

  const calculateBounds = (start, end) => {
    const x = Math.min(start.x, end.x)
    const y = Math.min(start.y, end.y)
    const width = Math.abs(end.x - start.x)
    const height = Math.abs(end.y - start.y)

    return { x, y, width, height }
  }

  const handleTextSubmit = () => {
    if (textInput.trim()) {
      const shape = {
        type: TOOLS.TEXT,
        color: strokeColor,
        fontSize: fontSize,
        position: textInputPos,
        text: textInput.trim(),
      }
      
      setShapes(prev => [...prev, shape])
      addToHistory()
    }
    
    setShowTextInput(false)
    setTextInput('')
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      handleTextSubmit()
    } else if (e.key === 'Escape') {
      setShowTextInput(false)
      setTextInput('')
    }
  }

  const saveImage = () => {
    const canvas = canvasRef.current
    if (canvas && window.electronAPI) {
      const imageData = canvas.toDataURL('image/png')
      window.electronAPI.saveImage({
        imageData,
        defaultPath: `screenshot_${Date.now()}.png`,
      })
    }
  }

  const copyToClipboard = () => {
    const canvas = canvasRef.current
    if (canvas) {
      canvas.toBlob((blob) => {
        const item = new ClipboardItem({ 'image/png': blob })
        navigator.clipboard.write([item]).then(() => {
          alert('已复制到剪贴板')
        }).catch((err) => {
          console.error('复制失败:', err)
        })
      })
    }
  }

  const clearAll = () => {
    if (confirm('确定要清除所有标注吗？')) {
      setShapes([])
      addToHistory()
    }
  }

  const goBack = () => {
    navigate('/')
  }

  return (
    <div className="editor-container">
      <div className="editor-toolbar">
        <div className="editor-toolbar-group">
          <button onClick={goBack} title="返回">
            <span className="tool-icon">←</span>
          </button>
        </div>
        
        <div className="editor-toolbar-group">
          <button 
            className={currentTool === TOOLS.RECTANGLE ? 'active' : ''}
            onClick={() => setCurrentTool(TOOLS.RECTANGLE)}
            title="矩形标注"
          >
            <span className="tool-icon">□</span>
          </button>
          <button 
            className={currentTool === TOOLS.ARROW ? 'active' : ''}
            onClick={() => setCurrentTool(TOOLS.ARROW)}
            title="箭头标注"
          >
            <span className="tool-icon">→</span>
          </button>
          <button 
            className={currentTool === TOOLS.TEXT ? 'active' : ''}
            onClick={() => setCurrentTool(TOOLS.TEXT)}
            title="文字标注"
          >
            <span className="tool-icon">T</span>
          </button>
          <button 
            className={currentTool === TOOLS.MOSAIC ? 'active' : ''}
            onClick={() => setCurrentTool(TOOLS.MOSAIC)}
            title="马赛克"
          >
            <span className="tool-icon">▦</span>
          </button>
          <button 
            className={currentTool === TOOLS.CROP ? 'active' : ''}
            onClick={() => setCurrentTool(TOOLS.CROP)}
            title="裁剪"
          >
            <span className="tool-icon">✂</span>
          </button>
        </div>
        
        <div className="editor-toolbar-group">
          <div className="color-picker">
            <input 
              type="color" 
              value={strokeColor}
              onChange={(e) => setStrokeColor(e.target.value)}
              title="颜色选择"
            />
          </div>
        </div>
        
        <div className="editor-toolbar-group">
          <div className="size-picker">
            <span>大小:</span>
            <input 
              type="range" 
              min="1" 
              max="20" 
              value={strokeWidth}
              onChange={(e) => setStrokeWidth(parseInt(e.target.value))}
            />
            <span>{strokeWidth}</span>
          </div>
        </div>
        
        <div className="editor-toolbar-group">
          <div className="size-picker">
            <span>字体:</span>
            <input 
              type="range" 
              min="12" 
              max="48" 
              value={fontSize}
              onChange={(e) => setFontSize(parseInt(e.target.value))}
            />
            <span>{fontSize}px</span>
          </div>
        </div>
        
        <div className="editor-toolbar-group">
          <button onClick={undo} disabled={historyIndex <= 0} title="撤销">
            <span className="tool-icon">↶</span>
          </button>
          <button onClick={clearAll} title="清除所有">
            <span className="tool-icon">🗑</span>
          </button>
        </div>
        
        <div className="editor-toolbar-group" style={{ marginLeft: 'auto' }}>
          <button onClick={copyToClipboard} title="复制到剪贴板">
            <span className="tool-icon">📋</span>
          </button>
          <button onClick={saveImage} title="保存">
            <span className="tool-icon">💾</span>
          </button>
        </div>
      </div>
      
      <div className="editor-canvas-container">
        {!imageLoaded && (
          <div style={{ color: 'white', fontSize: '1.25rem' }}>
            正在加载图片...
          </div>
        )}
        
        {imageLoaded && (
          <div className="editor-canvas-wrapper">
            <canvas
              ref={canvasRef}
              width={canvasSize.width}
              height={canvasSize.height}
              className="editor-canvas"
              style={{
                cursor: currentTool === TOOLS.ARROW ? 'crosshair' : 
                        currentTool === TOOLS.TEXT ? 'text' : 'crosshair',
                maxWidth: '100%',
                maxHeight: '100%',
              }}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseUp}
            />
            
            {mosaicSelection && (
              <div 
                className="mosaic-selection"
                style={{
                  left: mosaicSelection.x,
                  top: mosaicSelection.y,
                  width: mosaicSelection.width,
                  height: mosaicSelection.height,
                  pointerEvents: 'none',
                }}
              />
            )}
            
            {cropSelection && (
              <div 
                className="crop-selection"
                style={{
                  left: cropSelection.x,
                  top: cropSelection.y,
                  width: cropSelection.width,
                  height: cropSelection.height,
                  pointerEvents: 'none',
                }}
              />
            )}
            
            {showTextInput && (
              <div 
                className="text-input-overlay"
                style={{
                  left: textInputPos.x,
                  top: textInputPos.y,
                }}
              >
                <input
                  type="text"
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="输入文字..."
                  autoFocus
                  style={{
                    fontSize: `${fontSize}px`,
                    color: strokeColor,
                    minWidth: '100px',
                  }}
                />
                <div style={{ marginTop: '0.5rem', textAlign: 'right' }}>
                  <button 
                    onClick={() => {
                      setShowTextInput(false)
                      setTextInput('')
                    }}
                    style={{
                      marginRight: '0.5rem',
                      padding: '0.25rem 0.5rem',
                      borderRadius: '4px',
                      border: '1px solid #ccc',
                      cursor: 'pointer',
                    }}
                  >
                    取消
                  </button>
                  <button 
                    onClick={handleTextSubmit}
                    style={{
                      padding: '0.25rem 0.5rem',
                      borderRadius: '4px',
                      border: 'none',
                      backgroundColor: '#3498db',
                      color: 'white',
                      cursor: 'pointer',
                    }}
                  >
                    确定
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default Editor
