#!/usr/bin/env python3
"""
测试修复后的文档分析功能
"""

import asyncio
import aiohttp
import json

async def test_fixed_analysis():
    """测试修复后的文档分析"""
    print("🔍 Testing fixed document analysis...")
    
    request_data = {
        "project_name": "招标文档智能分析测试",
        "dataset_id": "98b0d204727b11f0bf8eeed892cd7f54",
        "document_id": "6f831ff472e911f0900aeed892cd7f54"
    }
    
    async with aiohttp.ClientSession() as session:
        try:
            async with session.post(
                "http://localhost:8000/api/analyze",
                json=request_data,
                headers={"Content-Type": "application/json"},
                timeout=aiohttp.ClientTimeout(total=300)
            ) as response:
                if response.status == 200:
                    data = await response.json()
                    print(f"✅ Analysis completed")
                    print(f"   Success: {data['success']}")
                    
                    if data['success']:
                        result = data['result']
                        print(f"   Result length: {len(result)} characters")
                        
                        # 保存结果
                        with open('fixed_analysis_result.txt', 'w', encoding='utf-8') as f:
                            f.write(result)
                        
                        print("📄 Analysis result saved to: fixed_analysis_result.txt")
                        print("\n" + "="*60)
                        print("📋 ANALYSIS PREVIEW:")
                        print("="*60)
                        print(result[:800] + "..." if len(result) > 800 else result)
                        
                        return True
                    else:
                        print(f"   Error: {data.get('error', 'Unknown error')}")
                        return False
                else:
                    error_text = await response.text()
                    print(f"❌ Analysis failed: HTTP {response.status}")
                    print(f"   Error: {error_text}")
                    return False
                    
        except Exception as e:
            print(f"❌ Analysis error: {e}")
            return False

if __name__ == "__main__":
    success = asyncio.run(test_fixed_analysis())
    print(f"\n{'✅ Test passed!' if success else '❌ Test failed!'}")