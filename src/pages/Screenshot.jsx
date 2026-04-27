import React, { useState, useEffect, useRef, useCallback } from 'react'

function Screenshot() {
  const [screenshotType, setScreenshotType] = useState(null)
  const [isSelecting, setIsSelecting] = useState(false)
  const [selection, setSelection] = useState(null)
  const [startPos, setStartPos] = useState(null)
  const [currentPos, setCurrentPos] = useState(null)
  const [windows, setWindows] = useState([])
  const [selectedWindow, setSelectedWindow] = useState(null)
  const [showWindowList, setShowWindowList] = useState(false)
  const [screenshotImage, setScreenshotImage] = useState(null)
  
  const containerRef = useRef(null)
  const canvasRef = useRef(null)

  useEffect(() => {
    const handleStartScreenshot = (event, data) => {
      setScreenshotType(data.type)
      captureScreen(data)
    }

    if (window.electronAPI) {
      window.electronAPI.startScreenshot(handleStartScreenshot)
    }

    document.addEventListener('keydown', handleKeyDown)

    return () => {
      if (window.electronAPI) {
        window.electronAPI.removeListener('start-screenshot', handleStartScreenshot)
      }
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  const captureScreen = async (data) => {
    if (window.electronAPI) {
      const result = await window.electronAPI.captureScreen({ bounds: data.bounds })
      if (result.success) {
        setScreenshotImage(result.image)
        
        if (data.type === 'region') {
          // 区域截图模式，等待用户选择
        } else if (data.type === 'window') {
          // 窗口截图模式，显示窗口列表
          setShowWindowList(true)
          // 这里应该获取窗口列表，简化处理
          setWindows([
            { id: 1, title: '桌面截图工具', bounds: { x: 100, y: 100, width: 800, height: 600 } },
            { id: 2, title: '文件资源管理器', bounds: { x: 200, y: 200, width: 900, height: 500 } },
            { id: 3, title: 'Chrome 浏览器', bounds: { x: 50, y: 50, width: 1000, height: 700 } },
          ])
        } else if (data.type === 'fullscreen') {
          // 全屏截图，直接完成
          setTimeout(() => {
            handleScreenshotComplete(result.image)
          }, 500)
        }
      }
    }
  }

  const handleKeyDown = useCallback((e) => {
    if (e.key === 'Escape') {
      cancelScreenshot()
    }
  }, [])

  const handleMouseDown = (e) => {
    if (screenshotType !== 'region' || showWindowList) return

    const rect = containerRef.current.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top

    setStartPos({ x, y })
    setCurrentPos({ x, y })
    setIsSelecting(true)
  }

  const handleMouseMove = (e) => {
    if (!isSelecting || screenshotType !== 'region' || showWindowList) return

    const rect = containerRef.current.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top

    setCurrentPos({ x, y })

    if (startPos) {
      const selection = calculateSelection(startPos, { x, y })
      setSelection(selection)
    }
  }

  const handleMouseUp = () => {
    if (!isSelecting || screenshotType !== 'region') return

    setIsSelecting(false)
  }

  const calculateSelection = (start, end) => {
    const x = Math.min(start.x, end.x)
    const y = Math.min(start.y, end.y)
    const width = Math.abs(end.x - start.x)
    const height = Math.abs(end.y - start.y)

    return { x, y, width, height }
  }

  const handleWindowSelect = (window) => {
    setSelectedWindow(window)
    setShowWindowList(false)
    setSelection(window.bounds)
  }

  const cancelScreenshot = () => {
    if (window.electronAPI) {
      window.electronAPI.screenshotCancelled()
    }
  }

  const handleScreenshotComplete = (imageData = screenshotImage) => {
    if (selection && screenshotType === 'region') {
      // 裁剪选中的区域
      const croppedImage = cropImage(imageData, selection)
      if (window.electronAPI) {
        window.electronAPI.screenshotCompleted({ imageData: croppedImage })
      }
    } else if (selectedWindow && screenshotType === 'window') {
      // 裁剪选中的窗口
      const croppedImage = cropImage(imageData, selectedWindow.bounds)
      if (window.electronAPI) {
        window.electronAPI.screenshotCompleted({ imageData: croppedImage })
      }
    } else {
      // 全屏截图
      if (window.electronAPI) {
        window.electronAPI.screenshotCompleted({ imageData })
      }
    }
  }

  const cropImage = (imageData, bounds) => {
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    const img = new Image()
    
    canvas.width = bounds.width
    canvas.height = bounds.height
    
    img.src = imageData
    
    ctx.drawImage(
      img,
      bounds.x, bounds.y, bounds.width, bounds.height,
      0, 0, bounds.width, bounds.height
    )
    
    return canvas.toDataURL('image/png')
  }

  const handleResize = (direction, e) => {
    e.stopPropagation()
    // 简化处理，实际项目中需要实现更复杂的调整逻辑
    console.log('调整选择区域:', direction)
  }

  return (
    <div 
      ref={containerRef}
      className="screenshot-container"
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
    >
      <div className="screenshot-overlay">
        {screenshotImage && (
          <img 
            src={screenshotImage} 
            alt="screenshot" 
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        )}
      </div>

      {selection && (
        <div 
          className="screenshot-selection"
          style={{
            left: selection.x,
            top: selection.y,
            width: selection.width,
            height: selection.height,
          }}
        >
          <div 
            className="screenshot-selection-handle top-left"
            onMouseDown={(e) => handleResize('top-left', e)}
          />
          <div 
            className="screenshot-selection-handle top-right"
            onMouseDown={(e) => handleResize('top-right', e)}
          />
          <div 
            className="screenshot-selection-handle bottom-left"
            onMouseDown={(e) => handleResize('bottom-left', e)}
          />
          <div 
            className="screenshot-selection-handle bottom-right"
            onMouseDown={(e) => handleResize('bottom-right', e)}
          />
        </div>
      )}

      {selection && (
        <div 
          className="screenshot-info"
          style={{
            left: selection.x,
            top: selection.y - 30,
          }}
        >
          {Math.round(selection.width)} × {Math.round(selection.height)}
        </div>
      )}

      {selection && (
        <div 
          className="screenshot-toolbar"
          style={{
            left: selection.x + selection.width - 200,
            top: selection.y + selection.height + 10,
          }}
        >
          <button onClick={handleScreenshotComplete} title="确认">
            ✓
          </button>
          <button onClick={cancelScreenshot} title="取消">
            ✕
          </button>
        </div>
      )}

      {showWindowList && windows.length > 0 && (
        <div 
          className="screenshot-window-list"
          style={{
            left: window.innerWidth / 2 - 150,
            top: window.innerHeight / 2 - 150,
          }}
        >
          <div style={{ padding: '0.5rem 1rem', color: 'white', fontWeight: 'bold', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
            选择窗口
          </div>
          {windows.map((window) => (
            <div 
              key={window.id}
              className={`screenshot-window-item ${selectedWindow?.id === window.id ? 'active' : ''}`}
              onClick={() => handleWindowSelect(window)}
            >
              {window.title}
            </div>
          ))}
          <div style={{ padding: '0.5rem 1rem', borderTop: '1px solid rgba(255,255,255,0.1)', display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
            <button 
              style={{ 
                padding: '0.25rem 0.75rem', 
                borderRadius: '4px', 
                border: 'none', 
                cursor: 'pointer',
                backgroundColor: 'transparent',
                color: 'white'
              }}
              onClick={cancelScreenshot}
            >
              取消
            </button>
            {selectedWindow && (
              <button 
                style={{ 
                  padding: '0.25rem 0.75rem', 
                  borderRadius: '4px', 
                  border: 'none', 
                  cursor: 'pointer',
                  backgroundColor: '#3498db',
                  color: 'white'
                }}
                onClick={handleScreenshotComplete}
              >
                确认
              </button>
            )}
          </div>
        </div>
      )}

      {!selection && !showWindowList && (
        <div 
          style={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            backgroundColor: 'rgba(0, 0, 0, 0.7)',
            color: 'white',
            padding: '1rem 2rem',
            borderRadius: '8px',
            textAlign: 'center',
            pointerEvents: 'none',
          }}
        >
          <div style={{ fontSize: '1.25rem', marginBottom: '0.5rem' }}>
            {screenshotType === 'region' && '拖动鼠标选择区域'}
            {screenshotType === 'window' && '请等待窗口列表加载'}
            {screenshotType === 'fullscreen' && '全屏截图中...'}
          </div>
          <div style={{ fontSize: '0.875rem', opacity: 0.7 }}>
            按 ESC 取消
          </div>
        </div>
      )}
    </div>
  )
}

export default Screenshot
