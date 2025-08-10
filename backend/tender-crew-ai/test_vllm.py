#!/usr/bin/env python3
"""
测试vLLM连接
"""

import requests
import json
from config.settings import settings

def test_vllm_connection():
    """测试vLLM API连接"""
    try:
        print("🔍 Testing vLLM API connection...")
        print(f"Base URL: {settings.VLLM_BASE_URL}")
        print(f"Model: {settings.VLLM_MODEL}")
        print(f"API Key: {settings.VLLM_API_KEY}")
        
        # 测试简单的对话
        data = {
            "model": settings.VLLM_MODEL,
            "messages": [
                {"role": "user", "content": "你好，请简单介绍一下你自己。"}
            ],
            "max_tokens": 100,
            "temperature": 0.7
        }
        
        headers = {
            "Authorization": f"Bearer {settings.VLLM_API_KEY}",
            "Content-Type": "application/json"
        }
        
        response = requests.post(
            f"{settings.VLLM_BASE_URL}/chat/completions",
            headers=headers,
            json=data,
            timeout=30
        )
        
        if response.status_code == 200:
            result = response.json()
            content = result["choices"][0]["message"]["content"]
            print("✅ vLLM API connection successful!")
            print(f"Response: {content[:100]}...")
            return True
        else:
            print(f"❌ vLLM API connection failed: HTTP {response.status_code}")
            print(f"Response: {response.text}")
            return False
        
    except Exception as e:
        print(f"❌ vLLM API connection failed: {e}")
        return False

if __name__ == "__main__":
    success = test_vllm_connection()
    exit(0 if success else 1)