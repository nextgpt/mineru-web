"""
RAGFlow集成工具
"""

import requests
import aiohttp
import asyncio
from typing import Dict, List, Any, Optional
from crewai.tools import BaseTool
from pydantic import BaseModel, Field
from config.settings import settings


class RAGFlowSearchInput(BaseModel):
    """RAGFlow搜索输入模型"""
    question: str = Field(..., description="要搜索的问题或查询内容")
    dataset_id: str = Field(..., description="数据集ID")
    document_id: Optional[str] = Field(None, description="可选的文档ID，用于限制搜索范围")
    similarity_threshold: float = Field(0.2, description="相似度阈值")
    top_k: int = Field(6, description="返回的最相关结果数量")


class RAGFlowTool(BaseTool):
    """RAGFlow文档检索工具"""
    
    name: str = "ragflow_search"
    description: str = "从RAGFlow知识库中搜索相关文档内容，用于获取招标文档的具体信息"
    args_schema: type[BaseModel] = RAGFlowSearchInput
    
    def __init__(self):
        super().__init__()
        # 使用私有属性避免Pydantic验证
        self._base_url = settings.RAGFLOW_BASE_URL
        self._api_key = settings.RAGFLOW_API_KEY
        self._headers = {
            "Authorization": f"Bearer {self._api_key}",
            "Content-Type": "application/json"
        }
    
    def _run(self, question: str, dataset_id: str, document_id: Optional[str] = None, 
             similarity_threshold: float = 0.2, top_k: int = 6) -> str:
        """同步执行文档检索"""
        try:
            # 构建请求数据
            data = {
                "question": question,
                "dataset_ids": [dataset_id],
                "similarity_threshold": similarity_threshold,
                "top_k": top_k
            }
            
            if document_id:
                data["document_ids"] = [document_id]
            
            # 发送请求
            response = requests.post(
                f"{self._base_url}/api/v1/retrieval",
                headers=self._headers,
                json=data,
                timeout=30
            )
            
            if response.status_code == 200:
                result = response.json()
                return self._format_search_results(result.get("data", {}), question)
            else:
                return f"搜索失败: HTTP {response.status_code} - {response.text}"
                
        except Exception as e:
            return f"搜索过程中发生错误: {str(e)}"
    
    def _format_search_results(self, data: Dict[str, Any], question: str) -> str:
        """格式化搜索结果"""
        chunks = data.get("chunks", [])
        
        if not chunks:
            return f"未找到与问题 '{question}' 相关的内容。"
        
        # 按相似度排序
        sorted_chunks = sorted(chunks, key=lambda x: x.get("similarity", 0), reverse=True)
        
        result = f"基于问题 '{question}' 的搜索结果：\n\n"
        
        for i, chunk in enumerate(sorted_chunks[:5], 1):  # 只取前5个最相关的结果
            content = chunk.get("content", "").strip()
            similarity = chunk.get("similarity", 0)
            
            result += f"**相关内容 {i}** (相似度: {similarity:.3f}):\n"
            result += f"{content}\n\n"
        
        result += f"共找到 {len(chunks)} 个相关片段，以上是最相关的 {min(5, len(chunks))} 个结果。"
        
        return result


class RAGFlowDatasetTool(BaseTool):
    """RAGFlow数据集管理工具"""
    
    name: str = "ragflow_dataset_info"
    description: str = "获取RAGFlow数据集和文档信息"
    
    def __init__(self):
        super().__init__()
        # 使用私有属性避免Pydantic验证
        self._base_url = settings.RAGFLOW_BASE_URL
        self._api_key = settings.RAGFLOW_API_KEY
        self._headers = {
            "Authorization": f"Bearer {self._api_key}",
            "Content-Type": "application/json"
        }
    
    def _run(self, action: str = "list_datasets") -> str:
        """获取数据集信息"""
        try:
            if action == "list_datasets":
                response = requests.get(
                    f"{self._base_url}/api/v1/datasets",
                    headers=self._headers,
                    timeout=30
                )
                
                if response.status_code == 200:
                    result = response.json()
                    datasets = result.get("data", [])
                    
                    if not datasets:
                        return "未找到任何数据集。"
                    
                    info = "可用的数据集：\n\n"
                    for dataset in datasets:
                        info += f"- ID: {dataset.get('id', 'N/A')}\n"
                        info += f"  名称: {dataset.get('name', 'N/A')}\n"
                        info += f"  文档数量: {dataset.get('document_count', 0)}\n"
                        info += f"  状态: {dataset.get('status', 'N/A')}\n\n"
                    
                    return info
                else:
                    return f"获取数据集列表失败: HTTP {response.status_code}"
            
            return "不支持的操作"
            
        except Exception as e:
            return f"获取数据集信息时发生错误: {str(e)}"


# 创建工具实例
ragflow_search_tool = RAGFlowTool()
ragflow_dataset_tool = RAGFlowDatasetTool()