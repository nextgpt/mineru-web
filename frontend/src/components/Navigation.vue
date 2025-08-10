<template>
  <aside class="sidebar">
    <div class="logo-area">
      <img src="/logo.png" alt="logo" class="logo" />
    </div>
    <nav class="nav-menu">
      <div 
        v-for="item in menuItems" 
        :key="item.path" 
        class="nav-item" 
        :class="{ active: isActiveRoute(item.path) }" 
        @click="navigateTo(item.path)" 
        :title="item.tooltip"
      >
        <el-icon :size="24">
          <component :is="item.icon" />
        </el-icon>
        <!-- 生成状态指示器 -->
        <div 
          v-if="item.path === '/stepwise' && hasActiveGeneration" 
          class="generation-indicator"
          :title="generationStatus"
        >
          <div class="pulse-dot"></div>
        </div>
      </div>
    </nav>
    <div class="sidebar-bottom">
      <el-icon 
        class="sidebar-icon" 
        :class="{ active: isActiveRoute('/settings') }" 
        @click="navigateTo('/settings')" 
        title="设置"
      >
        <Setting />
      </el-icon>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { HomeFilled, Document, Setting, MagicStick } from '@element-plus/icons-vue'
import { useGenerationStore } from '@/store/generation'

const router = useRouter()
const route = useRoute()
const generationStore = useGenerationStore()

// 检查是否有活跃的生成任务
const hasActiveGeneration = computed(() => {
  return generationStore.hasActiveTask || 
         generationStore.state.outlineStatus === 'loading' || 
         generationStore.state.contentStatus === 'loading'
})

// 生成状态描述
const generationStatus = computed(() => {
  const progressInfo = generationStore.getProgressInfo()
  return progressInfo ? `${progressInfo.stage}: ${Math.round(progressInfo.progress)}%` : ''
})

const menuItems = [
  { icon: HomeFilled, path: '/', tooltip: '首页' },
  { icon: Document, path: '/projects', tooltip: '项目' },
  { icon: MagicStick, path: '/stepwise', tooltip: '智能生成' }
]

const isActiveRoute = (path: string) => {
  if (path === '/') {
    return route.path === '/'
  }
  return route.path.startsWith(path)
}

const navigateTo = (path: string) => {
  if (route.path !== path) {
    router.push(path)
  }
}
</script>

<style scoped>
.sidebar {
  width: 80px;
  background: #ffffff;
  display: flex;
  flex-direction: column;
  align-items: center;
  box-shadow: 2px 0 8px rgba(0, 0, 0, 0.08);
  z-index: 10;
  box-sizing: border-box;
  height: 100vh;
  overflow-y: auto;
  border-right: 1px solid #e4e7ed;
}

.logo-area {
  height: 64px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  border-bottom: 1px solid #e4e7ed;
}

.logo {
  width: 40px;
  height: 40px;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.nav-menu {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 24px;
  width: 100%;
  padding: 0 16px;
}

.nav-item {
  width: 48px;
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.3s ease;
  position: relative;
  margin: 0 auto;
  background: transparent;
  border: 1px solid transparent;
}

.nav-item::after {
  content: attr(title);
  position: absolute;
  left: 60px;
  top: 50%;
  transform: translateY(-50%);
  background: rgba(0, 0, 0, 0.9);
  color: white;
  padding: 6px 12px;
  border-radius: 6px;
  font-size: 12px;
  white-space: nowrap;
  opacity: 0;
  pointer-events: none;
  transition: all 0.3s ease;
  z-index: 1000;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

.nav-item:hover::after {
  opacity: 1;
  transform: translateY(-50%) translateX(4px);
}

.nav-item {
  color: #606266;
}

.nav-item.active, .nav-item:hover {
  background: linear-gradient(135deg, #409eff 0%, #67c23a 100%);
  color: white;
  box-shadow: 0 4px 12px rgba(64, 158, 255, 0.3);
  transform: translateY(-2px);
}

.nav-item.active {
  border: 1px solid rgba(255, 255, 255, 0.3);
}

.sidebar-bottom {
  display: flex;
  flex-direction: column;
  gap: 16px;
  align-items: center;
  margin-bottom: 24px;
  width: 100%;
  padding: 0 16px;
}

.sidebar-icon {
  font-size: 22px;
  color: #606266;
  cursor: pointer;
  transition: all 0.3s ease;
  padding: 12px;
  border-radius: 12px;
  background: transparent;
}

.sidebar-icon:hover, .sidebar-icon.active {
  color: #409eff;
  background: #f0f4ff;
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(64, 158, 255, 0.2);
}

.generation-indicator {
  position: absolute;
  top: 8px;
  right: 8px;
  width: 8px;
  height: 8px;
}

.pulse-dot {
  width: 8px;
  height: 8px;
  background: #67c23a;
  border-radius: 50%;
  animation: pulse 2s infinite;
}

@keyframes pulse {
  0% {
    transform: scale(0.95);
    box-shadow: 0 0 0 0 rgba(103, 194, 58, 0.7);
  }
  
  70% {
    transform: scale(1);
    box-shadow: 0 0 0 10px rgba(103, 194, 58, 0);
  }
  
  100% {
    transform: scale(0.95);
    box-shadow: 0 0 0 0 rgba(103, 194, 58, 0);
  }
}

/* 响应式设计 */
@media (max-width: 768px) {
  .sidebar {
    width: 60px;
  }
  
  .nav-item {
    width: 44px;
    height: 44px;
  }
}

@media (max-width: 480px) {
  .sidebar {
    width: 50px;
  }
  
  .nav-item {
    width: 40px;
    height: 40px;
  }
}
</style>