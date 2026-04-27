import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'

function Home({ initialImage, onImageUsed }) {
  const navigate = useNavigate()
  const [autoStart, setAutoStart] = useState(false)

  useEffect(() => {
    const fetchConfig = async () => {
      if (window.electronAPI) {
        const savedAutoStart = await window.electronAPI.getConfig('autoStart')
        if (savedAutoStart !== undefined) {
          setAutoStart(savedAutoStart)
        }
      }
    }

    fetchConfig()
  }, [])

  useEffect(() => {
    if (initialImage) {
      navigate('/editor')
      onImageUsed()
    }
  }, [initialImage, navigate, onImageUsed])

  const handleScreenshotType = (type) => {
    // 这里应该触发主进程的截图功能
    console.log(`触发${type}截图`)
  }

  const handleAutoStartChange = async (e) => {
    const newValue = e.target.checked
    setAutoStart(newValue)
    
    if (window.electronAPI) {
      await window.electronAPI.setConfig('autoStart', newValue)
    }
  }

  return (
    <div className="home-container">
      <div className="home-header">
        <h1>桌面截图工具</h1>
        <p>快速、简单、高效的跨平台截图解决方案</p>
      </div>

      <div className="screenshot-options">
        <div 
          className="screenshot-option"
          onClick={() => handleScreenshotType('region')}
        >
          <div className="screenshot-option-icon">🖱️</div>
          <h3>区域截图</h3>
          <p>快捷键: Alt+A</p>
        </div>

        <div 
          className="screenshot-option"
          onClick={() => handleScreenshotType('window')}
        >
          <div className="screenshot-option-icon">🪟</div>
          <h3>窗口截图</h3>
          <p>快捷键: Alt+W</p>
        </div>

        <div 
          className="screenshot-option"
          onClick={() => handleScreenshotType('fullscreen')}
        >
          <div className="screenshot-option-icon">🖥️</div>
          <h3>全屏截图</h3>
          <p>快捷键: Alt+F</p>
        </div>
      </div>

      <div className="settings-section">
        <h2>设置</h2>
        
        <div className="setting-item">
          <label>开机自启</label>
          <input 
            type="checkbox" 
            checked={autoStart}
            onChange={handleAutoStartChange}
          />
        </div>
      </div>
    </div>
  )
}

export default Home
