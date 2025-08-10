#!/usr/bin/env python3
"""
测试分步骤标书生成流程
"""

import asyncio
import aiohttp
import json
import time

async def test_stepwise_process():
    """测试分步骤标书生成流程"""
    print("🚀 Testing Stepwise Tender Generation Process")
    print("=" * 60)
    
    # 步骤1：开始分步骤流程（分析文档 + 生成大纲）
    step1_request = {
        "project_name": "分步骤流程测试项目",
        "dataset_id": "98b0d204727b11f0bf8eeed892cd7f54",
        "document_id": "6f831ff472e911f0900aeed892cd7f54"
    }
    
    async with aiohttp.ClientSession() as session:
        try:
            print("📋 步骤1：分析文档并生成大纲...")
            print(f"Project: {step1_request['project_name']}")
            print(f"Dataset ID: {step1_request['dataset_id']}")
            print(f"Document ID: {step1_request['document_id']}")
            
            start_time = time.time()
            
            async with session.post(
                "http://localhost:8000/api/stepwise-start",
                json=step1_request,
                headers={"Content-Type": "application/json"},
                timeout=aiohttp.ClientTimeout(total=900)  # 15分钟超时
            ) as response:
                if response.status == 200:
                    data = await response.json()
                    step1_time = time.time() - start_time
                    
                    print(f"\\n✅ 步骤1完成 ({step1_time:.1f}秒)")
                    print(f"   Success: {data['success']}")
                    
                    if data['success']:
                        outline = data['result']
                        print(f"   大纲长度: {len(outline)} 字符")
                        
                        # 保存大纲
                        with open('generated_outline.txt', 'w', encoding='utf-8') as f:
                            f.write(f"# 生成的技术方案大纲\\n")
                            f.write(f"项目名称: {step1_request['project_name']}\\n")
                            f.write(f"生成时间: {step1_time:.1f}秒\\n")
                            f.write("=" * 80 + "\\n")
                            f.write(outline)
                        
                        print("📄 大纲已保存到: generated_outline.txt")
                        
                        # 显示大纲预览
                        print("\\n" + "="*60)
                        print("📋 生成的大纲预览:")
                        print("="*60)
                        
                        lines = outline.split('\\n')
                        for i, line in enumerate(lines[:30]):  # 显示前30行
                            if line.strip():
                                print(line)
                        
                        if len(lines) > 30:
                            print(f"\\n... (完整大纲共 {len(lines)} 行，已保存到文件)")
                        
                        # 模拟用户确认大纲
                        print("\\n" + "="*60)
                        print("⏳ 模拟用户确认大纲...")
                        await asyncio.sleep(2)  # 模拟用户查看时间
                        
                        # 步骤2：用户确认大纲后生成内容
                        step2_request = {
                            "project_name": step1_request['project_name'],
                            "outline": outline,
                            "settings": {
                                "length": "medium",
                                "quality": "expert"
                            }
                        }
                        
                        print("📝 步骤2：基于确认的大纲生成详细内容...")
                        
                        step2_start = time.time()
                        
                        async with session.post(
                            "http://localhost:8000/api/stepwise-content",
                            json=step2_request,
                            headers={"Content-Type": "application/json"},
                            timeout=aiohttp.ClientTimeout(total=1200)  # 20分钟超时
                        ) as content_response:
                            if content_response.status == 200:
                                content_data = await content_response.json()
                                step2_time = time.time() - step2_start
                                total_time = time.time() - start_time
                                
                                print(f"\\n✅ 步骤2完成 ({step2_time:.1f}秒)")
                                print(f"   Success: {content_data['success']}")
                                
                                if content_data['success']:
                                    content = content_data['result']
                                    print(f"   内容长度: {len(content)} 字符")
                                    
                                    # 保存完整内容
                                    with open('stepwise_final_content.txt', 'w', encoding='utf-8') as f:
                                        f.write(f"# 分步骤流程生成的标书内容\\n")
                                        f.write(f"项目名称: {step1_request['project_name']}\\n")
                                        f.write(f"步骤1时间: {step1_time:.1f}秒\\n")
                                        f.write(f"步骤2时间: {step2_time:.1f}秒\\n")
                                        f.write(f"总时间: {total_time:.1f}秒\\n")
                                        f.write("=" * 80 + "\\n")
                                        f.write(content)
                                    
                                    print("📄 最终内容已保存到: stepwise_final_content.txt")
                                    
                                    # 显示内容预览
                                    print("\\n" + "="*60)
                                    print("📋 生成的内容预览:")
                                    print("="*60)
                                    
                                    content_lines = content.split('\\n')
                                    for line in content_lines[:20]:  # 显示前20行
                                        if line.strip():
                                            print(line)
                                    
                                    if len(content_lines) > 20:
                                        print(f"\\n... (完整内容共 {len(content_lines)} 行，已保存到文件)")
                                    
                                    print(f"\\n🎉 分步骤流程完成!")
                                    print(f"   总耗时: {total_time:.1f}秒")
                                    print(f"   步骤1 (分析+大纲): {step1_time:.1f}秒")
                                    print(f"   步骤2 (内容生成): {step2_time:.1f}秒")
                                    
                                    return True
                                else:
                                    print(f"   Error: {content_data.get('error', 'Unknown error')}")
                                    return False
                            else:
                                error_text = await content_response.text()
                                print(f"❌ 步骤2失败: HTTP {content_response.status}")
                                print(f"   Error: {error_text[:500]}...")
                                return False
                    else:
                        print(f"   Error: {data.get('error', 'Unknown error')}")
                        return False
                else:
                    error_text = await response.text()
                    print(f"❌ 步骤1失败: HTTP {response.status}")
                    print(f"   Error: {error_text[:500]}...")
                    return False
                    
        except asyncio.TimeoutError:
            print("❌ 流程超时")
            return False
        except Exception as e:
            print(f"❌ 流程错误: {e}")
            return False

if __name__ == "__main__":
    success = asyncio.run(test_stepwise_process())
    print(f"\\n{'🎉 分步骤流程测试成功!' if success else '❌ 分步骤流程测试失败!'}")
    print("=" * 60)