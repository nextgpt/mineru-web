<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { useRoute } from 'vue-router'
import { Document, User, Clock } from '@element-plus/icons-vue'
import Navigation from './components/Navigation.vue'

const route = useRoute()

// 当前时间
const currentTime = ref('')
const updateTime = () => {
  const now = new Date()
  currentTime.value = now.toLocaleTimeString('zh-CN', { 
    hour12: false,
    hour: '2-digit',
    minute: '2-digit'
  })
}

// 定时更新时间
let timeInterval: number
onMounted(() => {
  updateTime()
  timeInterval = window.setInterval(updateTime, 1000)
})

onUnmounted(() => {
  if (timeInterval) {
    clearInterval(timeInterval)
  }
})
</script>

<template>
  <div class="mineru-layout">
    <!-- 导航组件 -->
    <Navigation />

    <!-- 主内容区 -->
    <div class="main-area">
      <template v-if="route.name === 'FilePreview' || route.name === 'StepwiseGenerator'">
        <router-view />
      </template>
      <template v-else>
        <!-- 顶部状态栏 -->
        <header class="top-header">
          <div class="header-left">
            <div class="brand-section">
              <el-icon class="brand-icon"><Document /></el-icon>
              <h1 class="brand-title">智能标书生成</h1>
            </div>
          </div>
          <div class="header-right">
            <div class="user-section">
              <el-avatar :size="32" class="user-avatar">
                <el-icon><User /></el-icon>
              </el-avatar>
              <span class="user-name">管理员</span>
            </div>
            <div class="time-section">
              <el-icon class="time-icon"><Clock /></el-icon>
              <span class="time-display">{{ currentTime }}</span>
            </div>
          </div>
        </header>

        <!-- 主内容面板 -->
        <div class="main-content-panel">
          <!-- 网格背景 -->
          <div class="grid-background"></div>
          
          <!-- 内容区域 -->
          <div class="content-wrapper">
            <router-view />
          </div>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.mineru-layout {
  display: flex;
  height: 100vh;
  overflow: hidden;
  background: #f5f7fa;
  box-sizing: border-box;
}

.main-area {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  box-sizing: border-box;
  height: 100vh;
}

/* 顶部状态栏 */
.top-header {
  height: 64px;
  background: #ffffff;
  border-bottom: 1px solid #e4e7ed;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 32px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
  flex-shrink: 0;
  position: relative;
  z-index: 100;
}

.header-left {
  display: flex;
  align-items: center;
}

.brand-section {
  display: flex;
  align-items: center;
  gap: 12px;
}

.brand-icon {
  font-size: 28px;
  color: #409eff;
  filter: drop-shadow(0 2px 4px rgba(64, 158, 255, 0.2));
}

.brand-title {
  font-size: 20px;
  font-weight: 700;
  color: #1a1a1a;
  margin: 0;
  letter-spacing: -0.5px;
}

.header-right {
  display: flex;
  align-items: center;
  gap: 32px;
}

.user-section {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 16px;
  background: #f8f9fa;
  border-radius: 24px;
  border: 1px solid #e4e7ed;
  transition: all 0.3s ease;
}

.user-section:hover {
  background: #f0f2f5;
  transform: translateY(-1px);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.user-avatar {
  background: linear-gradient(135deg, #409eff 0%, #67c23a 100%);
  border: 2px solid #ffffff;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.user-name {
  font-size: 14px;
  font-weight: 500;
  color: #1a1a1a;
}

.time-section {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  background: #f8f9fa;
  border-radius: 24px;
  border: 1px solid #e4e7ed;
  transition: all 0.3s ease;
}

.time-section:hover {
  background: #f0f2f5;
  transform: translateY(-1px);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.time-icon {
  font-size: 16px;
  color: #409eff;
}

.time-display {
  font-size: 14px;
  font-weight: 500;
  color: #1a1a1a;
  font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', monospace;
}

/* 主内容面板 */
.main-content-panel {
  flex: 1;
  position: relative;
  overflow: hidden;
}

/* 网格背景 */
.grid-background {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-image: 
    linear-gradient(rgba(64, 158, 255, 0.05) 1px, transparent 1px),
    linear-gradient(90deg, rgba(64, 158, 255, 0.05) 1px, transparent 1px);
  background-size: 40px 40px;
  pointer-events: none;
}

/* 内容包装器 */
.content-wrapper {
  position: relative;
  z-index: 1;
  height: 100%;
  overflow-y: auto;
  padding: 0;
  box-sizing: border-box;
}

/* 响应式设计 */
@media (max-width: 768px) {
  .top-header {
    padding: 0 16px;
    height: 56px;
  }
  
  .brand-section {
    gap: 8px;
  }
  
  .brand-icon {
    font-size: 24px;
  }
  
  .brand-title {
    font-size: 16px;
  }
  
  .header-right {
    gap: 16px;
  }
  
  .user-section {
    padding: 6px 12px;
    gap: 8px;
  }
  
  .user-name {
    display: none;
  }
  
  .time-section {
    padding: 6px 12px;
    gap: 6px;
  }
  
  .time-display {
    font-size: 12px;
  }
}

@media (max-width: 480px) {
  .top-header {
    padding: 0 12px;
  }
  
  .brand-title {
    display: none;
  }
  
  .header-right {
    gap: 12px;
  }
  
  .user-section,
  .time-section {
    padding: 4px 8px;
  }
  
  .user-avatar {
    width: 24px !important;
    height: 24px !important;
  }
  
  .time-icon {
    font-size: 14px;
  }
}
</style>
