#!/usr/bin/env python3
"""
CrewAI标书生成系统测试脚本
"""

import asyncio
import aiohttp
import json
import sys
from pathlib import Path

BASE_URL = "http://localhost:8000"

async def test_health():
    """测试健康检查"""
    print("🔍 Testing health check...")
    async with aiohttp.ClientSession() as session:
        try:
            async with session.get(f"{BASE_URL}/health") as response:
                if response.status == 200:
                    data = await response.json()
                    print(f"✅ Health check passed")
                    print(f"   Status: {data['status']}")
                    print(f"   RAGFlow: {data['services']['ragflow']}")
                    print(f"   CrewAI: {data['services']['crewai']}")
                    return True
                else:
                    print(f"❌ Health check failed: {response.status}")
                    return False
        except Exception as e:
            print(f"❌ Health check error: {e}")
            return False

async def test_datasets():
    """测试数据集列表"""
    print("\n📋 Testing datasets list...")
    async with aiohttp.ClientSession() as session:
        try:
            async with session.get(f"{BASE_URL}/api/datasets") as response:
                if response.status == 200:
                    data = await response.json()
                    print(f"✅ Datasets list retrieved")
                    print(f"   Success: {data['success']}")
                    if data['success']:
                        print(f"   Data preview: {data['data'][:200]}...")
                    return True
                else:
                    error_text = await response.text()
                    print(f"❌ Datasets list failed: {response.status}")
                    print(f"   Error: {error_text}")
                    return False
        except Exception as e:
            print(f"❌ Datasets list error: {e}")
            return False

async def test_document_analysis():
    """测试文档分析"""
    print("\n📄 Testing document analysis...")
    
    request_data = {
        "project_name": "CrewAI招标文档测试项目",
        "dataset_id": "98b0d204727b11f0bf8eeed892cd7f54",
        "document_id": "2e40b852728b11f0835ceed892cd7f54"
    }
    
    async with aiohttp.ClientSession() as session:
        try:
            async with session.post(
                f"{BASE_URL}/api/analyze",
                json=request_data,
                headers={"Content-Type": "application/json"},
                timeout=aiohttp.ClientTimeout(total=300)
            ) as response:
                if response.status == 200:
                    data = await response.json()
                    print(f"✅ Document analysis completed")
                    print(f"   Success: {data['success']}")
                    print(f"   Type: {data['type']}")
                    if data['success']:
                        result_preview = data['result'][:300] + "..." if len(data['result']) > 300 else data['result']
                        print(f"   Result preview: {result_preview}")
                        
                        # 保存结果用于后续测试
                        with open('analysis_result.txt', 'w', encoding='utf-8') as f:
                            f.write(data['result'])
                        print(f"   💾 Analysis result saved to analysis_result.txt")
                        
                        return data['result']
                    else:
                        print(f"   Error: {data.get('error', 'Unknown error')}")
                        return None
                else:
                    error_text = await response.text()
                    print(f"❌ Document analysis failed: {response.status}")
                    print(f"   Error: {error_text}")
                    return None
        except Exception as e:
            print(f"❌ Document analysis error: {e}")
            return None

async def test_outline_generation(analysis_result: str):
    """测试大纲生成"""
    print("\n📝 Testing outline generation...")
    
    request_data = {
        "project_name": "CrewAI测试项目",
        "analysis_result": analysis_result
    }
    
    async with aiohttp.ClientSession() as session:
        try:
            async with session.post(
                f"{BASE_URL}/api/outline",
                json=request_data,
                headers={"Content-Type": "application/json"},
                timeout=aiohttp.ClientTimeout(total=300)
            ) as response:
                if response.status == 200:
                    data = await response.json()
                    print(f"✅ Outline generation completed")
                    print(f"   Success: {data['success']}")
                    print(f"   Type: {data['type']}")
                    if data['success']:
                        result_preview = data['result'][:300] + "..." if len(data['result']) > 300 else data['result']
                        print(f"   Result preview: {result_preview}")
                        
                        # 保存结果
                        with open('outline_result.txt', 'w', encoding='utf-8') as f:
                            f.write(data['result'])
                        print(f"   💾 Outline result saved to outline_result.txt")
                        
                        return data['result']
                    else:
                        print(f"   Error: {data.get('error', 'Unknown error')}")
                        return None
                else:
                    error_text = await response.text()
                    print(f"❌ Outline generation failed: {response.status}")
                    print(f"   Error: {error_text}")
                    return None
        except Exception as e:
            print(f"❌ Outline generation error: {e}")
            return None

async def test_full_pipeline():
    """测试完整流水线"""
    print("\n🚀 Testing full pipeline...")
    
    request_data = {
        "project_name": "CrewAI招标文档完整流水线测试",
        "dataset_id": "98b0d204727b11f0bf8eeed892cd7f54",
        "document_id": "6f831ff472e911f0900aeed892cd7f54",
        "settings": {
            "length": "medium",
            "quality": "expert"
        }
    }
    
    async with aiohttp.ClientSession() as session:
        try:
            async with session.post(
                f"{BASE_URL}/api/full-pipeline",
                json=request_data,
                headers={"Content-Type": "application/json"},
                timeout=aiohttp.ClientTimeout(total=600)  # 10分钟超时
            ) as response:
                if response.status == 200:
                    data = await response.json()
                    print(f"✅ Full pipeline completed")
                    print(f"   Success: {data['success']}")
                    print(f"   Type: {data['type']}")
                    print(f"   Project: {data.get('project_name', 'N/A')}")
                    if data['success']:
                        result_preview = data['result'][:500] + "..." if len(data['result']) > 500 else data['result']
                        print(f"   Result preview: {result_preview}")
                        
                        # 保存完整结果
                        with open('full_pipeline_result.txt', 'w', encoding='utf-8') as f:
                            f.write(data['result'])
                        print(f"   💾 Full pipeline result saved to full_pipeline_result.txt")
                        
                        return True
                    else:
                        print(f"   Error: {data.get('error', 'Unknown error')}")
                        return False
                else:
                    error_text = await response.text()
                    print(f"❌ Full pipeline failed: {response.status}")
                    print(f"   Error: {error_text}")
                    return False
        except Exception as e:
            print(f"❌ Full pipeline error: {e}")
            return False

async def main():
    """主测试函数"""
    print("🎯 CrewAI Tender Generation System Test")
    print("=" * 60)
    
    # 测试健康检查
    if not await test_health():
        print("\n❌ Server is not available. Please start the server first:")
        print("   cd backend/tender-crew-ai")
        print("   python main.py")
        return
    
    # 测试数据集列表
    await test_datasets()
    
    # 测试文档分析
    analysis_result = await test_document_analysis()
    
    if analysis_result:
        # 测试大纲生成
        outline_result = await test_outline_generation(analysis_result)
    
    # 测试完整流水线
    await test_full_pipeline()
    
    print("\n" + "=" * 60)
    print("🎉 All tests completed!")
    print("📁 Generated files:")
    print("   📄 analysis_result.txt")
    print("   📄 outline_result.txt") 
    print("   📄 full_pipeline_result.txt")

if __name__ == "__main__":
    asyncio.run(main())