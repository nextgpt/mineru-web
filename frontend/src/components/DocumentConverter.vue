<template>
  <div class="document-converter">
    <el-card class="converter-card">
      <template #header>
        <div class="card-header">
          <el-icon class="header-icon"><Switch /></el-icon>
          <span>文档转换</span>
        </div>
      </template>
      
      <div class="converter-content">
        <div class="source-info">
          <div class="info-item">
            <span class="label">源文件：</span>
            <span class="value">{{ sourceFileName }}</span>
          </div>
          <div class="info-item">
            <span class="label">源格式：</span>
            <el-tag type="info">{{ sourceFormat }}</el-tag>
          </div>
        </div>
        
        <div class="conversion-arrow">
          <el-icon size="24" color="#409eff"><Right /></el-icon>
        </div>
        
        <div class="target-selection">
          <div class="selection-label">目标格式：</div>
          <el-select 
            v-model="targetFormat" 
            placeholder="选择目标格式"
            size="large"
            class="format-select"
          >
            <el-option
              v-for="format in availableFormats"
              :key="format.value"
              :label="format.label"
              :value="format.value"
              :disabled="format.disabled"
            >
              <div class="format-option">
                <el-icon class="format-icon">
                  <component :is="format.icon" />
                </el-icon>
                <span class="format-name">{{ format.label }}</span>
                <el-tag v-if="format.premium" type="warning" size="small">高级</el-tag>
              </div>
            </el-option>
          </el-select>
        </div>
        
        <div class="conversion-options" v-if="targetFormat">
          <el-divider content-position="left">转换选项</el-divider>
          
          <div class="options-grid">
            <div class="option-item">
              <el-checkbox v-model="options.preserveFormatting">
                保持原始格式
              </el-checkbox>
            </div>
            <div class="option-item">
              <el-checkbox v-model="options.includeImages">
                包含图片
              </el-checkbox>
            </div>
            <div class="option-item">
              <el-checkbox v-model="options.compressOutput">
                压缩输出
              </el-checkbox>
            </div>
            <div class="option-item">
              <el-checkbox v-model="options.addWatermark">
                添加水印
              </el-checkbox>
            </div>
          </div>
          
          <div class="quality-setting" v-if="needsQualitySetting">
            <div class="setting-label">输出质量：</div>
            <el-slider
              v-model="options.quality"
              :min="1"
              :max="100"
              :step="1"
              show-stops
              show-tooltip
              class="quality-slider"
            />
            <div class="quality-labels">
              <span>低</span>
              <span>中</span>
              <span>高</span>
            </div>
          </div>
        </div>
        
        <div class="conversion-actions">
          <el-button 
            type="primary" 
            size="large"
            :loading="converting"
            :disabled="!targetFormat"
            @click="startConversion"
            class="convert-btn"
          >
            <el-icon class="btn-icon"><Magic /></el-icon>
            {{ converting ? '转换中...' : '开始转换' }}
          </el-button>
          
          <el-button 
            size="large"
            @click="resetConverter"
            :disabled="converting"
          >
            重置
          </el-button>
        </div>
        
        <!-- 转换进度 -->
        <div class="conversion-progress" v-if="converting">
          <el-progress 
            :percentage="conversionProgress" 
            :status="progressStatus"
            :stroke-width="8"
          />
          <p class="progress-text">{{ progressMessage }}</p>
        </div>
        
        <!-- 转换结果 -->
        <div class="conversion-result" v-if="conversionResult">
          <el-alert
            :title="conversionResult.success ? '转换成功！' : '转换失败'"
            :type="conversionResult.success ? 'success' : 'error'"
            :description="conversionResult.message"
            show-icon
            :closable="false"
          />
          
          <div v-if="conversionResult.success" class="result-actions">
            <el-button type="success" @click="downloadResult">
              <el-icon><Download /></el-icon>
              下载转换后的文件
            </el-button>
            <el-button @click="previewResult">
              <el-icon><View /></el-icon>
              预览结果
            </el-button>
          </div>
        </div>
      </div>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { ElMessage } from 'element-plus'
import {
  Switch,
  Right,
  MagicStick as Magic,
  Download,
  View,
  Document,
  Picture,
  DocumentCopy,
  Files,
  Tickets
} from '@element-plus/icons-vue'

interface Props {
  sourceFileName: string
  sourceFormat: string
  sourceUrl?: string
}

interface ConversionOption {
  preserveFormatting: boolean
  includeImages: boolean
  compressOutput: boolean
  addWatermark: boolean
  quality: number
}

interface ConversionResult {
  success: boolean
  message: string
  downloadUrl?: string
  previewUrl?: string
}

const props = defineProps<Props>()

const emit = defineEmits<{
  converted: [result: ConversionResult]
  download: [url: string]
  preview: [url: string]
}>()

// 响应式数据
const targetFormat = ref('')
const converting = ref(false)
const conversionProgress = ref(0)
const progressStatus = ref<'success' | 'exception' | 'warning' | ''>('')
const progressMessage = ref('')
const conversionResult = ref<ConversionResult | null>(null)

const options = ref<ConversionOption>({
  preserveFormatting: true,
  includeImages: true,
  compressOutput: false,
  addWatermark: false,
  quality: 80
})

// 可用的转换格式
const availableFormats = computed(() => {
  const sourceFormat = props.sourceFormat.toLowerCase()
  const formats = [
    {
      value: 'pdf',
      label: 'PDF',
      icon: Document,
      disabled: sourceFormat === 'pdf',
      premium: false
    },
    {
      value: 'docx',
      label: 'Word文档',
      icon: DocumentCopy,
      disabled: sourceFormat === 'docx',
      premium: false
    },
    {
      value: 'xlsx',
      label: 'Excel表格',
      icon: Tickets,
      disabled: sourceFormat === 'xlsx',
      premium: false
    },
    {
      value: 'pptx',
      label: 'PowerPoint演示',
      icon: Files,
      disabled: sourceFormat === 'pptx',
      premium: false
    },
    {
      value: 'html',
      label: 'HTML网页',
      icon: Document,
      disabled: sourceFormat === 'html',
      premium: false
    },
    {
      value: 'txt',
      label: '纯文本',
      icon: Document,
      disabled: sourceFormat === 'txt',
      premium: false
    },
    {
      value: 'jpg',
      label: 'JPEG图片',
      icon: Picture,
      disabled: sourceFormat === 'jpg',
      premium: true
    },
    {
      value: 'png',
      label: 'PNG图片',
      icon: Picture,
      disabled: sourceFormat === 'png',
      premium: true
    }
  ]
  
  return formats.filter(format => !format.disabled)
})

// 是否需要质量设置
const needsQualitySetting = computed(() => {
  const imageFormats = ['jpg', 'png', 'webp']
  return imageFormats.includes(targetFormat.value)
})

// 开始转换
const startConversion = async () => {
  if (!targetFormat.value) {
    ElMessage.warning('请选择目标格式')
    return
  }
  
  converting.value = true
  conversionProgress.value = 0
  progressStatus.value = ''
  conversionResult.value = null
  
  try {
    // 模拟转换过程
    const steps = [
      { progress: 20, message: '正在分析源文件...' },
      { progress: 40, message: '正在处理文档内容...' },
      { progress: 60, message: '正在应用转换选项...' },
      { progress: 80, message: '正在生成目标文件...' },
      { progress: 100, message: '转换完成！' }
    ]
    
    for (const step of steps) {
      await new Promise(resolve => setTimeout(resolve, 1000))
      conversionProgress.value = step.progress
      progressMessage.value = step.message
    }
    
    progressStatus.value = 'success'
    
    // 模拟转换结果
    conversionResult.value = {
      success: true,
      message: `文件已成功转换为 ${targetFormat.value.toUpperCase()} 格式`,
      downloadUrl: `/api/convert/download/${Date.now()}.${targetFormat.value}`,
      previewUrl: `/api/convert/preview/${Date.now()}.${targetFormat.value}`
    }
    
    emit('converted', conversionResult.value)
    ElMessage.success('文档转换完成！')
    
  } catch (error) {
    progressStatus.value = 'exception'
    progressMessage.value = '转换失败，请重试'
    
    conversionResult.value = {
      success: false,
      message: '转换过程中发生错误：' + (error as Error).message
    }
    
    ElMessage.error('文档转换失败')
  } finally {
    setTimeout(() => {
      converting.value = false
    }, 1000)
  }
}

// 下载结果
const downloadResult = () => {
  if (conversionResult.value?.downloadUrl) {
    emit('download', conversionResult.value.downloadUrl)
    window.open(conversionResult.value.downloadUrl, '_blank')
    ElMessage.success('开始下载转换后的文件')
  }
}

// 预览结果
const previewResult = () => {
  if (conversionResult.value?.previewUrl) {
    emit('preview', conversionResult.value.previewUrl)
    ElMessage.info('正在打开预览')
  }
}

// 重置转换器
const resetConverter = () => {
  targetFormat.value = ''
  conversionResult.value = null
  conversionProgress.value = 0
  progressStatus.value = ''
  progressMessage.value = ''
  
  options.value = {
    preserveFormatting: true,
    includeImages: true,
    compressOutput: false,
    addWatermark: false,
    quality: 80
  }
  
  ElMessage.info('转换器已重置')
}

// 监听目标格式变化
watch(targetFormat, (newFormat) => {
  if (newFormat) {
    conversionResult.value = null
  }
})
</script>

<style scoped>
.document-converter {
  width: 100%;
  max-width: 600px;
  margin: 0 auto;
}

.converter-card {
  border-radius: 12px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
}

.card-header {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 16px;
  font-weight: 600;
  color: #1a1a1a;
}

.header-icon {
  color: #409eff;
  font-size: 18px;
}

.converter-content {
  padding: 8px 0;
}

.source-info {
  background: #f8f9fa;
  padding: 16px;
  border-radius: 8px;
  margin-bottom: 20px;
}

.info-item {
  display: flex;
  align-items: center;
  margin-bottom: 8px;
}

.info-item:last-child {
  margin-bottom: 0;
}

.label {
  font-weight: 600;
  color: #606266;
  min-width: 80px;
  margin-right: 12px;
}

.value {
  color: #1a1a1a;
  font-weight: 500;
}

.conversion-arrow {
  text-align: center;
  margin: 20px 0;
}

.target-selection {
  margin-bottom: 24px;
}

.selection-label {
  font-weight: 600;
  color: #1a1a1a;
  margin-bottom: 12px;
}

.format-select {
  width: 100%;
}

.format-option {
  display: flex;
  align-items: center;
  gap: 8px;
}

.format-icon {
  color: #409eff;
}

.format-name {
  flex: 1;
}

.conversion-options {
  margin-bottom: 24px;
}

.options-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
  margin-bottom: 20px;
}

.option-item {
  padding: 8px;
  background: #f8f9fa;
  border-radius: 6px;
}

.quality-setting {
  margin-top: 16px;
}

.setting-label {
  font-weight: 600;
  color: #1a1a1a;
  margin-bottom: 12px;
}

.quality-slider {
  margin-bottom: 8px;
}

.quality-labels {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: #909399;
}

.conversion-actions {
  display: flex;
  gap: 12px;
  justify-content: center;
  margin-bottom: 24px;
}

.convert-btn {
  min-width: 140px;
}

.btn-icon {
  margin-right: 6px;
}

.conversion-progress {
  margin-bottom: 24px;
}

.progress-text {
  text-align: center;
  margin-top: 8px;
  color: #606266;
  font-size: 14px;
}

.conversion-result {
  margin-top: 20px;
}

.result-actions {
  display: flex;
  gap: 12px;
  justify-content: center;
  margin-top: 16px;
}

/* 响应式设计 */
@media (max-width: 768px) {
  .options-grid {
    grid-template-columns: 1fr;
  }
  
  .conversion-actions {
    flex-direction: column;
  }
  
  .result-actions {
    flex-direction: column;
  }
}
</style>