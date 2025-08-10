#!/usr/bin/env python3
"""
简单的文档分析测试
"""

import asyncio
from tools.ragflow_tool import ragflow_search_tool

async def test_ragflow_search():
    """测试RAGFlow搜索功能"""
    try:
        print("🔍 Testing RAGFlow search...")
        
        # 测试搜索
        result = ragflow_search_tool._run(
            question="项目的技术要求是什么？",
            dataset_id="98b0d204727b11f0bf8eeed892cd7f54",
            document_id="6f831ff472e911f0900aeed892cd7f54"
        )
        
        print("✅ RAGFlow search successful!")
        print(f"Result preview: {result[:300]}...")
        return True
        
    except Exception as e:
        print(f"❌ RAGFlow search failed: {e}")
        return False

if __name__ == "__main__":
    asyncio.run(test_ragflow_search())