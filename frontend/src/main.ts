import { createApp } from 'vue'
import './style.css'
import './styles/tender-generator.scss'
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
import * as ElementPlusIconsVue from '@element-plus/icons-vue'
import { createPinia } from 'pinia'
import router from './router'
import App from './App.vue'
import { validateConfig } from '@/config'

const app = createApp(App)

// 验证配置
try {
  validateConfig()
} catch (error) {
  console.error('Configuration validation failed:', error)
}

// 注册所有图标
for (const [key, component] of Object.entries(ElementPlusIconsVue)) {
  app.component(key, component)
}

app.use(ElementPlus)
app.use(createPinia())
app.use(router)

app.mount('#app')
