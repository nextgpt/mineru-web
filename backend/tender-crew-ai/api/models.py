"""
API数据模型
"""

from pydantic import BaseModel, Field
from typing import Optional, Dict, Any
from enum import Enum


class GenerationLength(str, Enum):
    """生成长度枚举"""
    SHORT = "short"
    MEDIUM = "medium"
    MEDIUM_LONG = "medium-long"
    LONG = "long"
    EXTRA_LONG = "extra-long"


class GenerationQuality(str, Enum):
    """生成质量枚举"""
    STANDARD = "standard"
    EXPERT = "expert"


class GenerationSettings(BaseModel):
    """生成设置"""
    length: GenerationLength = GenerationLength.MEDIUM
    quality: GenerationQuality = GenerationQuality.EXPERT


class AnalysisRequest(BaseModel):
    """文档分析请求"""
    project_name: str = Field(..., description="项目名称")
    dataset_id: str = Field(..., description="RAGFlow数据集ID")
    document_id: Optional[str] = Field(None, description="可选的文档ID")


class OutlineRequest(BaseModel):
    """大纲生成请求"""
    project_name: str = Field(..., description="项目名称")
    analysis_result: str = Field(..., description="文档分析结果")


class ContentRequest(BaseModel):
    """内容生成请求"""
    project_name: str = Field(..., description="项目名称")
    outline: str = Field(..., description="大纲内容")
    settings: GenerationSettings = Field(default_factory=GenerationSettings)


class FullPipelineRequest(BaseModel):
    """完整流水线请求"""
    project_name: str = Field(..., description="项目名称")
    dataset_id: str = Field(..., description="RAGFlow数据集ID")
    document_id: Optional[str] = Field(None, description="可选的文档ID")
    settings: GenerationSettings = Field(default_factory=GenerationSettings)


class TaskResponse(BaseModel):
    """任务响应"""
    success: bool
    result: Optional[str] = None
    error: Optional[str] = None
    type: str
    project_name: Optional[str] = None


class StepwiseRequest(BaseModel):
    """分步骤流程请求"""
    project_name: str = Field(..., description="项目名称")
    dataset_id: str = Field(..., description="RAGFlow数据集ID")
    document_id: Optional[str] = Field(None, description="可选的文档ID")


class OutlineConfirmationRequest(BaseModel):
    """大纲确认请求"""
    project_name: str = Field(..., description="项目名称")
    outline: str = Field(..., description="确认的大纲内容")
    settings: GenerationSettings = Field(default_factory=GenerationSettings)
    dataset_id: Optional[str] = Field(None, description="RAGFlow数据集ID")
    document_id: Optional[str] = Field(None, description="可选的文档ID")


class HealthResponse(BaseModel):
    """健康检查响应"""
    status: str
    message: str
    services: Dict[str, Any]