<script setup>
import { relatedArticlesMap } from '@theme/data/relatedArticles'

const relatedArticles = relatedArticlesMap['ko-kr/stage-2/frontend/lovart-assets'] ?? []
</script>

# Nano Banana에서 출발해 나만의 소재 생성 에이전트 만들기

## 제1장: 1분 만에 첫 이미지 소재 생성하기

디자인, 스타일, 프롬프트를 논하기 전에, 최소한의 단계로 첫 번째 이미지를 생성해 보겠습니다.

### 1.1 Nano Banana 알아보기

디자인 스타일이나 프롬프트 엔지니어링을 논하기 전에, 더 중요한 것을 먼저 확인합니다. **이미지를 실제로 생성할 수 있다는 것을 직접 확인하는 것입니다.**

현재 주류 대형 모델은 이미 이미지 생성 및 편집 능력을 갖추고 있으며, 이 유형의 모델을 일반적으로 **생성형 모델**이라고 합니다.

프로세스를 최대한 단순하게 하기 위해, 이 튜토리얼에서는 안정적인 이미지 생성 및 편집 능력을 갖춘 모델을 예시로 선택했습니다. 바로 Nano Banana입니다. Google이 출시한 이미지 생성 모델로, 공식 명칭은 **Gemini 3.1 Flash Image Preview**이며, 자연어로 직접 이미지를 생성하는 것은 물론 기존 이미지를 기반으로 수정하는 것도 지원합니다.

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image1.png)

능력 면에서 보면, 다른 모델(GPT-4o, Claude, Qwen, Midjourney 등)과 본질적인 차이는 없습니다. **설명을 입력하면 모델이 결과를 생성합니다.**

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image2.png)![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image3.png)![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image4.png)

이것을 하나의 "붓"으로 이해할 수 있습니다. 이 장에서는 단 한 가지에만 집중합니다.
 👉 **이 붓이 당신의 손에서 첫 획을 그을 수 있는지 확인하는 것입니다.**

실제 사용에서 Nano Banana는 **Google AI Studio** 등 공식 플랫폼에서 직접 사용할 수도 있고, **API** 방식으로 개발 프로세스에 통합할 수도 있습니다. 이 튜토리얼에서는 API 호출 방식을 사용합니다. 현재 Nano Banana 2 모델도 출시되었으니, 최신 대형 모델로 시도해 볼 수 있습니다.

### 1.2 "Hello World" 수준의 생성

시작하기 전에 아래 세 단계만 완료하면 됩니다.

1. Trae(中 ByteDance의 AI 코딩 IDE)에서 새 폴더 만들기

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image5.png)

2. Python 파일 새로 만들기

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image6.png)

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image7.png)

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image8.png)

3. 아래 코드를 통째로 붙여 넣기

Trae는 필요한 환경 배포와 의존성 설치를 자동으로 완료하므로, 별도 설정이 필요 없습니다.

코드에는 Nano Banana의 API Key가 필요합니다. 여기서는 신청 절차를 설명하지 않습니다. API Key를 발급받아 해당 파라미터에 입력하기만 하면 됩니다. **이 단계에서는 코드 한 줄 한 줄을 이해하려 하지 않아도 됩니다. 성공적으로 실행되는 것이 목표입니다.**

```Python
# /// script
# dependencies = [
#  "gradio>=4.0.0",
#  "pillow>=10.0.0",
#  "requests>=2.31.0",
# ]
# ///

import gradio as gr
import requests
import base64
from PIL import Image
import io
import os
import time
import re
from typing import Optional, Dict, Any, List

# API 정보 설정
NANOBANANA_API_URL: str = "YOUR API URL"
NANOBANANA_API_KEY: str = "YOUR API KEY"
OUTPUT_DIR: str = "outputs"

# 출력 디렉터리 존재 확인
os.makedirs(OUTPUT_DIR, exist_ok=True)

def image_to_base64_data_uri(image: Image.Image) -> str:
    """
    PIL 이미지를 OpenAI API 호환 data URI 형식으로 변환합니다.
    """
    buffer = io.BytesIO()
    # PNG로 통일 변환하여 호환성 보장
    image.save(buffer, format="PNG")
    encoded = base64.b64encode(buffer.getvalue()).decode('utf-8')
    return f"data:image/png;base64,{encoded}"

def base64_to_image(base64_str: str) -> Optional[Image.Image]:
    """
    순수 base64 문자열을 PIL Image로 변환합니다.
    """
    try:
        image_bytes = base64.b64decode(base64_str)
        return Image.open(io.BytesIO(image_bytes))
    except Exception as e:
        print(f"Base64 디코딩 실패: {e}")
        return None

def extract_base64_from_response(content: Any) -> Optional[str]:
    """
    핵심 파싱 로직: API 응답의 content에서 이미지 Base64 데이터를 추출합니다.
    Markdown 형식과 구조화된 리스트 형식 모두 호환합니다.
    """
    if not content:
        return None

    base64_data = None

    # 1. 구조화 추출 시도 (List)
    # 응답 형식: [{"type": "image_url", "image_url": {"url": "data:..."}}]
    if isinstance(content, list):
        for part in reversed(content):  # 역순 탐색 — 최신 이미지가 보통 마지막에 있음
            if isinstance(part, dict):
                # image_url 또는 output_image 필드 확인
                img_field = part.get("image_url") or part.get("image") or part.get("output_image")
                if isinstance(img_field, dict):
                    url = img_field.get("url", "")
                    if url.startswith("data:image/") and "," in url:
                        return url.split(",", 1)[1].strip()

        # 리스트에 구조화 이미지가 없으면 리스트 내 텍스트를 합쳐서 Markdown 탐색
        text_parts = [
            str(p.get("text", ""))
            for p in content
            if isinstance(p, dict) and p.get("type") in ["text", "input_text"]
        ]
        content_str = "".join(text_parts)
    else:
        content_str = str(content)

    # 2. Markdown 정규식 추출 시도 (String)
    # 응답 형식: "Here is your image: ![img](data:image/png;base64,AAAA...)"
    pattern = re.compile(r"!\[.*?\]\((data:image/[^;]+;base64,[^)]+)\)", re.IGNORECASE)
    match = pattern.search(content_str)

    if match:
        data_url = match.group(1)
        if "," in data_url:
            return data_url.split(",", 1)[1].strip()

    return None

def synthesize(prompt: str, input_image: Optional[Image.Image]) -> Optional[Image.Image]:
    """
    Nanobanana API를 호출하여 이미지를 생성합니다.
    """
    if not prompt or not prompt.strip():
        gr.Warning("프롬프트를 입력하세요")
        return None

    print(f">>> 작업 시작: {prompt[:50]}...")

    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Bearer {NANOBANANA_API_KEY}"
    }

    # OpenAI Vision / Chat 표준에 맞는 payload 구성
    messages = []

    if input_image is not None:
        # image-to-image / 멀티모달 입력 모드
        print(">>> 입력 이미지 감지됨, 멀티모달 모드 사용")
        img_base64 = image_to_base64_data_uri(input_image)
        messages.append({
            "role": "user",
            "content": [
                {"type": "text", "text": prompt},
                {"type": "image_url", "image_url": {"url": img_base64}}
            ]
        })
    else:
        # 순수 text-to-image 모드
        messages.append({
            "role": "user",
            "content": prompt
        })

    payload = {
        "messages": messages,
        # 첫 번째 코드에서 사용 가능이 확인된 모델
        "model": "gemini-2.5-flash-image",
        # 선택 파라미터, API 지원 여부에 따라 다름
        "stream": False
    }

    try:
        # 타임아웃 시간 증가 — 이미지 생성은 보통 느림
        response = requests.post(NANOBANANA_API_URL, headers=headers, json=payload, timeout=120)

        # HTTP 상태 확인
        if response.status_code != 200:
            error_msg = f"API 요청 실패: {response.status_code} - {response.text}"
            print(error_msg)
            gr.Error(error_msg)
            return None

        result = response.json()
        # 디버그: 응답 결과 앞부분 출력 (디버깅 용이)
        print(f"API 원시 응답 (발췌): {str(result)[:200]}...")

        # Content 추출
        content = None
        if "choices" in result and len(result["choices"]) > 0:
            content = result["choices"][0].get("message", {}).get("content")

        if not content:
            gr.Warning("API 반환 결과에 content 필드가 없습니다")
            return None

        # 앞서 검증된 로직으로 Base64 추출
        base64_str = extract_base64_from_response(content)

        if base64_str:
            output_image = base64_to_image(base64_str)
            if output_image:
                return output_image

        # 이미지가 추출되지 않은 경우 — 모델이 거부했거나 텍스트만 반환한 경우
        text_content = str(content) if not isinstance(content, list) else " ".join([str(x) for x in content])
        gr.Info(f"이미지가 생성되지 않았습니다. 모델이 텍스트를 반환했습니다: {text_content[:100]}...")
        return None

    except requests.exceptions.Timeout:
        gr.Error("요청 시간 초과. 잠시 후 다시 시도하세요")
        return None
    except Exception as e:
        import traceback
        traceback.print_exc()
        gr.Error(f"알 수 없는 오류 발생: {str(e)}")
        return None

# Gradio 인터페이스 설정
with gr.Blocks(title="Nanobanana Image Generator") as app:
    gr.Markdown("# 🍌 Nanobanana Text/Image to Image")
    gr.Markdown("Gemini-2.5-Flash-Image 모델 기반. text-to-image 및 image-to-image를 지원합니다.")

    with gr.Row():
        with gr.Column():
            prompt_input = gr.Textbox(
                label="프롬프트 (Prompt)",
                placeholder="예: A cyberpunk cat holding a neon sign...",
                lines=3
            )
            image_input = gr.Image(
                label="참고 이미지 (선택 사항 — image-to-image용)",
                type="pil",
                height=300
            )
            submit_btn = gr.Button("생성 시작", variant="primary")

        with gr.Column():
            image_output = gr.Image(label="생성 결과", format="png")

    submit_btn.click(
        fn=synthesize,
        inputs=[prompt_input, image_input],
        outputs=image_output
    )

if __name__ == "__main__":
    app.launch(share=True)
```

Trae가 실행 성공을 알리면, 제공된 로컬 링크(보통 http://127.0.0.1:7860)를 클릭합니다.

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image9.png)

모든 것이 정상이면 이미 작동하는 AI 그림 인터페이스를 볼 수 있습니다.

이 인터페이스는 단순해 보이지만, 상업용 그림 도구의 가장 핵심적인 두 가지 능력인 text-to-image와 image-to-image를 이미 갖추고 있습니다.

* **왼쪽:** **지시 영역 (Input Zone)** — 여기서 명령을 내립니다.
* **Prompt (프롬프트 입력란):** 창의적인 설명을 입력합니다(영어 권장).
* **Input Image (참고 이미지 입력란):**
  * **text-to-image 모드:** 비워 둡니다.
  * **image-to-image 모드:** 로컬 이미지를 이곳에 드래그하면, AI가 해당 이미지를 기반으로 창작합니다.
* **Submit 버튼:** 클릭하면 명령을 전송하고 생성을 시작합니다.
* **오른쪽: 결과 영역 (Output Zone)** — 기적을 목격하는 곳으로, 생성 결과가 여기에 표시됩니다.

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image10.png)

이제 첫 번째 이미지를 생성해 볼 수 있습니다!

이번 예시에서 사용한 프롬프트는 다음과 같습니다.

> **A red apple**

이것은 의도적으로 단순화한 예시로, 어떤 스타일이나 파라미터 설명도 포함하지 않았습니다.

#### 실제 흐름

코드를 실행한 후의 흐름은 세 단계로 요약할 수 있습니다.

1. 텍스트 설명을 모델에 전송합니다
2. 모델이 해당 이미지를 생성합니다
3. 이미지가 로컬 파일로 저장됩니다

몇 초 후 로컬에서 생성 결과를 볼 수 있습니다. 모델 생성에는 랜덤성이 있으므로 같은 프롬프트에도 매번 다른 결과가 나올 수 있습니다. 여러 번 생성해서 마음에 드는 이미지를 선택하세요.

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image11.png)![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image12.png)

프롬프트를 더욱 풍부하게 만들어 더 많은 설명과 제약을 추가할 수도 있습니다. 예를 들어 다음 프롬프트를 사용하면 훨씬 특별한 이미지를 얻을 수 있습니다.

```Plain
"A hyper-realistic close-up of a fresh red apple with water droplets on its skin, sitting on a dark rustic wooden table. Cinematic dramatic lighting, rim light, shallow depth of field, bokeh background, 8k resolution, macro photography."
(초현실적인 물방울이 맺힌 신선한 빨간 사과 클로즈업. 어두운 거친 나무 테이블 위에 놓여 있습니다. 영화 수준의 극적인 조명, 림 라이트, 얕은 피사계 심도, 배경 보케, 8k 해상도, 접사 사진.)
```

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image13.png)

Output Image 영역에서 이미지를 클릭해 다운로드하면 로컬에 저장됩니다.

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image14.png)

### 1.3 이미지 생성 모델의 일반적인 소재 생성 시나리오

실제 업무에서 대형 모델의 이미지 생성은 **디자인 소재의 효율적인 생산**에 더 많이 활용되며, 단일 예술 작품 창작에 그치지 않습니다.

디자인 계열 마케팅 계정의 인기 게시물을 살펴보면, 대부분의 결과물이 두 가지 시나리오에 집중되어 있음을 알 수 있습니다.

* **text-to-image (0에서 1로)**
* **이미지 참고 후 이미지 생성 (1에서 N으로)**

#### 첫 번째. text-to-image: 디자인 소재 빠르게 확보

이 시나리오는 효율성에 초점을 맞춥니다. 디자인의 빈 공간(빈 상태 화면, 아바타, 삽화 등)을 채워야 할 때, AI는 본질적으로 **즉석 생성 이미지 라이브러리** 역할을 합니다.

1. ##### UI 디자인 소재 생성

* 최신 트렌드: Dribbble에서 자주 볼 수 있는 글래스모피즘, 클레이 스타일 3D 아이콘
* 일반적인 표현: 투명한 재질, 가장자리 발광, 캔디 배색의 기능 또는 날씨 아이콘

**예시 Prompt:**

> A set of 3D weather icons (sun, cloud, rain), glassmorphism style, frosted glass texture, soft pastel gradient colors, soft studio lighting, isometric view, transparent background, 4k.

（3D 날씨 아이콘 세트, 글래스모피즘 스타일, 성에 낀 질감, 부드러운 그라디언트 색상, 스튜디오 조명, 아이소메트릭 뷰）

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image15.png)

2. ##### 로고 생성

* 최신 트렌드: 미니멀 라인, 기하학적 조합의 테크 감성 로고
* 일반적인 표현: 흑백 배색, 네거티브 스페이스 디자인, 명확한 브랜드감

**예시 Prompt:**

> Minimalist vector logo design for a tech brand "Coffee Code", combining a coffee cup with coding brackets < >, flat design, solid black lines, white background, Paul Rand style, svg.

（미니멀 벡터 로고, 커피 컵과 코드 기호를 결합, 플랫 디자인, 순수 검은 선）

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image16.png)

3. ##### 공식 홈페이지용 사용자 이미지 생성

* 최신 트렌드: SaaS 공식 홈페이지에서 3D 가상 아바타를 많이 사용 — 실제 인물의 저작권 문제를 회피하기 위함
* 일반적인 표현: 친근한 표정, 만화적 비율, Pixar 또는 Memoji 스타일

**예시 Prompt:**

> Close-up portrait of a friendly young tech professional, smiling, Memoji 3D style, clay render, bright colors, soft lighting, solid plain background, Pixar character design.

（친근한 젊은 테크 종사자, 3D Memoji 스타일, 클레이 렌더링）

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image17.png)

4. ##### 글 삽화 생성

* 최신 트렌드: 테크 기업 블로그에서 자주 볼 수 있는 추상적인 플랫 일러스트
* 일반적인 표현: 보라-파랑 배색, 과장된 인물 비율, 떠다니는 UI 요소

**예시 Prompt:**

> Editorial flat illustration representing remote work, a person sitting on a giant globe using a laptop, corporate memphis art style, vibrant colors (purple and teal), vector texture.

（원격 근무 주제 플랫 일러스트, 코퍼레이트 멤피스 스타일）

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image18.png)

#### 두 번째. 이미지 참고 후 이미지 생성: 시각적 일관성 유지

이 시나리오는 **확장성**에 더 초점을 맞춥니다. 마음에 드는 메인 비주얼이 이미 있을 때, 스타일이 일관된 소재 세트를 생성해야 할 때 사용합니다.

5. ##### 메인 비주얼과 동일한 스타일의 버튼 또는 인터랙션 소재 이미지 세트

게임 개발에서 UI 일관성은 매우 중요합니다. 이미 메인 화면의 **"PLAY"** 버튼이 있고, 스타일이 통일된 기능 버튼 세트(일시정지, 설정, 홈 등)를 확장해야 한다고 가정해 보겠습니다. 손으로 직접 그리면 각 버튼의 광택, 원근감, 색상값을 완전히 일치시키기가 매우 어렵습니다.

**기본 작업 흐름:**

1. 기존의 파란색 "PLAY" 버튼 이미지를 저장합니다

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image19.png)

2. 인터페이스의 **Input Image** 영역에 드래그하여 이후 생성의 참고 원본으로 사용합니다
3. 프롬프트에서 스타일 설명은 그대로 두고, 주체 내용만 변경합니다

이 흐름에서 주체 설명만 바꾸면 기능은 다르지만 스타일이 동일한 버튼을 얻을 수 있습니다.

**예시 Prompt:**

**변형 A: 일시정지 버튼 (아이콘형)**

> A capsule-shaped game UI button with a white pause icon (two vertical bars) inside. Same glossy blue jelly style, shiny plastic texture, white thick outline, vector illustration, high quality.

（캡슐 모양 게임 UI 버튼, 흰색 일시정지 아이콘, 파란색 젤리 질감）

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image20.png)

**변형 B: 설정 버튼 (복잡한 아이콘)**

> A capsule-shaped game UI button with a white gear icon (settings symbol) inside. Same glossy blue jelly style, shiny plastic texture, white thick outline, vector illustration, high quality.

（캡슐 모양 게임 UI 버튼, 흰색 톱니바퀴 아이콘, 파란색 젤리 질감）

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image21.png)

**변형 C: 다시 하기 버튼 (형태 변경)**

버튼 형태를 조정해야 한다면, 프롬프트에서 직접 형태를 설명하면 됩니다. 모델은 재질 특성을 유지하면서 구조를 바꾸려 시도합니다.

> A round game UI button with a white circular arrow icon (replay symbol) inside. Same glossy blue jelly style, shiny plastic texture, white thick outline, vector illustration, high quality.

（원형 게임 UI 버튼, 순환 화살표 아이콘, 파란색 젤리 질감）

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image22.png)

이 작업 세트를 통해 버튼 기능과 아이콘을 교체하는 것은 물론 버튼 형태까지 바꿀 수 있지만, 모든 생성 결과는 재질, 배색, 명암에서 높은 일관성을 유지합니다. 이것이 바로 대형 모델이 디자인 소재 확장 시나리오에서 발휘하는 핵심 가치입니다.

## 제2장: 더 말을 잘 듣는 이미지 생성 보조 도구 — Lovart를 예시로

제1부에서는 코드로 Nano Banana를 직접 호출하여 "입력하면 생성되는" 기본 흐름을 경험했습니다. 이 방식은 요구 사항이 단순할 때는 문제가 없습니다. 하지만 생성 작업에 더 많은 제약이 포함되기 시작하면, 예를 들어:

* 스타일이 일관된 여러 장의 이미지가 필요한 경우
* 기존 결과물을 반복적으로 조정해야 하는 경우
* 사용자 입력에 따라 생성 방향을 동적으로 수정해야 하는 경우

단일 호출 방식은 점차 부족해집니다.

이때 **AI 에이전트**를 도입할 필요가 있습니다. 이 절에서는 Lovart(美 샌프란시스코의 AI 디자인 에이전트)를 예시로, 이미지 생성 모델에 "사고 레이어"가 생겼을 때 전체 워크플로우가 어떻게 달라지는지 보여 줍니다. 참고로 이것은 광고가 아니라, 여러분이 AI 에이전트의 편리함을 빠르게 파악할 수 있도록 돕기 위한 것입니다.

### 2.0 Lovart 처음 만나기: 나의 AI 디자인 에이전트

Lovart는 에이전트 기반의 디자인 도구 웹 앱입니다. 일반 이미지 생성 도구와 달리, 생성 전에 "사고와 계획"이라는 레이어가 추가되어 있습니다.

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image23.png)

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image24.png)

Lovart에 접속한 후, 다음 몇 가지 핵심 제어 항목을 이해해야 합니다.

#### 모델 선택

입력란 아래의 큐브 아이콘을 클릭하면 현재 사용 가능한 생성 모델(GPT Image, Flux 등)을 확인할 수 있습니다.

앞 예시와 일관성을 유지하기 위해, 이 절에서도 Nano Banana를 기본 생성 모델로 사용합니다.

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image25.png)

#### 사고 모드

이것이 Lovart의 핵심 스위치입니다.

* **Fast Mode（⚡）**: 네이티브 API에 가깝고, 응답이 빠르며 단일 이미지나 명확한 지시에 적합합니다
* **Thinking Mode（💡）**: 에이전트 모드로, AI가 먼저 요구 사항을 분해하고 프롬프트를 재작성한 뒤 생성을 실행합니다

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image26.png)

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image27.png)

#### 인터넷 연결 능력

지구본 아이콘을 켜면, 에이전트가 생성 과정에서 웹 정보(디자인 트렌드, 배색 스타일 등)를 검색해 보조 입력으로 활용할 수 있습니다.

### 2.1 왜 네이티브 API만으로는 부족한가?

Python으로 이미 품질 좋은 이미지를 생성할 수 있더라도, 네이티브 API는 복잡한 작업에서 여전히 한계가 있습니다. 핵심 이유는 네이티브 API가 본질적으로 명령형이라는 점에 있습니다. 특정 개체를 생성하라고 요청하면 바로 실행할 수 있지만, 입력이 "완전한 게임 소재 세트를 기획하라"로 바뀌면 목표를 스스로 여러 실행 가능한 단계로 분해하지 못합니다.

Lovart의 핵심 차이점은 에이전트 메커니즘에 있습니다. 사용자 입력과 이미지 생성 모델 사이에 이해와 계획을 위한 로직 레이어가 추가되어 있습니다. 사용자 의도를 먼저 파악하고, 작업을 분해하여 프롬프트를 재작성한 다음 생성을 실행합니다.

### 2.2 실전 데모: 5분 만에 IP 이모티콘 세트 만들기

**"프로그래머 오리 IP 이모티콘 세트 만들기"** 를 예시로, 에이전트가 전체 흐름에 어떻게 참여하는지 살펴보겠습니다.

#### 단계 1: 기획 (에이전트의 사고 능력)

**네이티브 API의 문제:**
캐릭터 설정, 감정 상태를 직접 생각하고, 각 이미지마다 프롬프트를 별도로 작성해야 합니다.

**Lovart의 방식:**

1. 💡 **Thinking Mode** 켜기
2. 한 줄의 명령을 입력합니다:

> 프로그래머 오리 IP 이모티콘 세트를 디자인해 주세요. 스타일은 플랫하고 귀엽게.

AI는 바로 그림을 그리지 않고, 먼저 인터넷에서 관련 프로그래머 오리 디자인 이미지를 검색합니다. 그런 다음 분해된 방안을 출력하여, Debug, Coffee Break, Panic 등의 장면을 자동으로 생성하고 각각에 대한 여러 시각적 설명을 생성합니다.

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image28.png)![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image29.png)

이 단계에서 AI는 "실행자"에서 "기획자"로 변화합니다. AI가 요구 사항 분석을 마치면, Lovart 캔버스 영역에서 다양한 스타일과 내용의 프로그래머 오리 이미지를 볼 수 있습니다. 마음에 드는 스타일을 선택해 보세요.

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image30.png)

#### 단계 2: 일관성 (참고 기반 시각적 앵커링)

Lovart에서 이미지는 결과물일 뿐 아니라, 이후 생성에도 참여합니다.

##### 전체 참고 이미지

* 스케치 중에서 가장 마음에 드는 "표준 오리"를 선택하고, 캔버스 영역에서 해당 이미지를 클릭합니다
* 해당 이미지가 자동으로 대화 영역에 나타나며, Reference로 사용됩니다

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image31.png)

* 새로운 동작(예: 기쁨)을 입력하고 생성합니다

생성 결과는 원본의 배색, 비율, 세부 사항을 이어받습니다.

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image32.png)

##### 부분 참고 / 다중 이미지 통합

전체 이미지를 참고로 사용하는 것 외에, Lovart는 다음도 지원합니다.

* **이미지의 특정 부분만 선택** (예: 모자나 표정만 참고)

캔버스 영역 왼쪽 탭에서 「Mark」 키를 선택한 뒤, 목표 이미지의 특정 영역을 표시합니다. 해당 내용이 대화 상자에 자동으로 동기화됩니다. 예를 들어 여기서는 배경색을 변경하도록 선택할 수 있습니다.

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image33.png)

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image34.png)

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image35.png)

새로 생성된 이미지는 배경색만 바뀐 것을 확인할 수 있으며, 이것은 우리가 입력한 요구 사항과 일치합니다.

* **여러 이미지에서 각각 하위 요소를 참조**하여 새 결과로 조합 생성

예를 들어, A 이미지의 캐릭터 주체는 그대로 유지하고 모자만 B 이미지의 스타일로 교체할 수 있습니다. 에이전트가 백그라운드에서 이러한 시각적 제약을 자동으로 통합합니다.

프로그래머 오리를 예시로, 첫 번째 이미지의 오리 형상을 유지하면서 두 번째 이미지의 주체 요소로 교체할 수 있습니다.

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image36.png)

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image37.png)

최종 효과도 매우 두드러집니다. 다른 조합도 시도해 보세요!

#### 단계 3: 결과물 (에이전트의 도구 호출)

생성이 완료된 후, 확대, 배경 제거, 지우기 등의 작업을 바로 실행할 수 있습니다.

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image38.png)

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image39.png)

이것들은 단순한 필터가 아니라, 에이전트가 서로 다른 도구를 자동으로 조율하여 완성한 결과입니다.

기본 스타일이 확정되면, 일련의 이모티콘 이미지를 매우 빠르게 생성할 수 있습니다.

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image40.png)

최종적으로 단순한 시연용 이미지가 아닌, 바로 납품 가능한 프로덕션급 소재를 얻게 됩니다.

### 2.3 사용 방법 및 요금제 안내

Lovart는 구독형 요금 모델을 채택하며, 플랜별로 사용 한도와 기능 권한이 다릅니다. 자세한 내용은 공식 홈페이지를 참고하세요.

이 튜토리얼에서는 어떤 플랜도 추천하거나 비교하지 않습니다. 실제 사용 중 필요가 생기면 개인 상황에 따라 유료 업그레이드를 선택할 수 있습니다.
현재 **알리페이(支付宝)** 등의 방식으로 결제가 가능합니다.

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image41.png)

#### 소결

Lovart는 기본 모델을 대체하는 것이 아니라, 에이전트 메커니즘을 통해 이미지 생성을 "단일 실행"에서 "연속 워크플로우"로 업그레이드합니다.

작업에 기획, 일관성, 결과물 납품이 포함되기 시작하면, 이런 도구의 장점이 매우 두드러집니다.

## 제3장: 직접 만들어 보는 스마트 드로잉 보조 도구

Lovart를 직접 사용하는 것 외에, 간소화된 버전의 드로잉 보조 도구를 직접 구현할 수도 있습니다.

이 장에서는 "글 자동 삽화"를 예시로, 실제 문제에서 출발하여 사고 능력을 갖춘 에이전트를 단계적으로 구축합니다.

### 3.1 문제점 도입: 왜 글을 이미지 생성 모델에 직접 주면 안 될까?

긴 글을 Nano Banana에 직접 입력하고 삽화를 요청하면, 일반적으로 이상적인 결과를 얻기가 어렵습니다. 이유는 모델이 "그림을 못 그리는" 것이 아니라, **긴 텍스트를 이해하는 데 적합하지 않기** 때문입니다.

이미지 생성 모델은 짧고 명확한 시각적 설명을 처리하는 데 더 적합합니다. 입력이 구조, 핵심 내용, 맥락 관계를 포함한 글로 바뀌면, 모델은 화면에서 실제로 표현해야 할 부분이 무엇인지 판단하지 못합니다. 이로 인해 생성 결과가 주제에서 벗어나거나 단편적인 세부 사항만 포착하고 전체를 아우르지 못합니다.

본질적으로 이미지 모델에는 "실행" 능력만 있고, 텍스트를 분석하고 취사선택하는 과정이 없습니다.

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image42.png)

### 3.2 해결 방향: 에이전트로 「이해」와 「실행」을 분리하기

이 문제를 해결하는 핵심은 더 복잡한 프롬프트가 아니라, **그림을 그리기 전에 먼저 충분히 생각하는 것**입니다. 따라서 생성 흐름에 독립적인 "사고 레이어"를 도입하고, 이를 기반으로 가장 단순하고 사용 가능한 에이전트를 구축합니다.

이 에이전트의 핵심 목표는 단 하나입니다. **최종 생성된 이미지가 사용자의 진짜 표현 의도에 최대한 가깝도록 하는 것입니다.**

전체 흐름은 다음과 같이 요약할 수 있습니다. **긴 텍스트 입력 → 언어 모델의 이해와 판단 → 적합한 시각적 프롬프트 생성 → 이미지 모델이 생성 실행 → 이미지 출력**

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image43.png)

그렇다면 우리가 구축하는 에이전트는 어떻게 사용자의 의도를 파악할까요?

여기서는 간소화된 **"사고 레이어"** 를 구현하기로 했습니다. 세 가지 다른 의도를 설정했습니다. 유효하지 않은 입력, 직접 이미지 생성, 이해가 필요한 긴 텍스트.

이 에이전트에서 각 역할의 분담은 네 가지로 요약할 수 있습니다.

1. **언어 모델은 의사결정 핵심 역할**
   글의 내용을 이해하고, 사용자 입력의 의도를 판단하며, 작업을 적합한 생성 경로로 분배합니다. "다음에 어떻게 할지"와 이미지 생성 프롬프트를 어떻게 생성할지를 결정합니다.
2. **이미지 모델은 실행자 역할**
   이미지 모델은 이해와 판단에 참여하지 않습니다. 이미 정리된 시각적 지시를 받아 이미지 렌더링에만 집중합니다.
3. **사용자는 개입 가능한 안내자 역할**
   텍스트를 직접 입력하는 것 외에, 사용자는 생성 과정에서 생성된 프롬프트를 수동으로 조정하거나 참고 이미지를 추가하여 생성을 보조하고, 최종 결과를 안내하고 미세 조정할 수 있습니다.
4. **Gradio와 백엔드 API는 전체 구동 레이어 역할**
   인터페이스, 모델 호출, 결과 표시를 연결하여 전체 에이전트가 완전한 웹 애플리케이션 형태로 안정적으로 동작하도록 보장합니다.

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image44.png)

### 3.3 실전 준비: API 발급받기

재미있어 보이죠? 위의 흐름을 실행하려면 두 종류의 API만 준비하면 됩니다.

#### 손(실행): Nano Banana API (이미지 생성)

제1장에서 이미 설정한 API Key와 API URL을 그대로 사용합니다. 별도 설정이 필요 없습니다.

#### 뇌(사고): SiliconFlow API (텍스트 사고)

"사고 레이어" 역할을 담당할 대형 언어 모델이 필요합니다. 이 튜토리얼에서는 SiliconFlow(中 AI 모델 추론·호스팅 플랫폼)가 제공하는 모델 서비스를 사용합니다: [https://cloud.siliconflow.cn](https://cloud.siliconflow.cn/)

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image45.png)

SiliconFlow는 OpenAI API 규격과 호환되는 인터페이스를 제공하므로, 표준 네트워크 요청으로 프로젝트에서 매우 편리하게 호출할 수 있습니다. 여기서는 무료 Qwen2.5-7B-Instruct 모델을 선택했으며, 호출에 필요한 내용은 모두 아래 프롬프트에 작성되어 있습니다. 시작하기 전에, 공식 홈페이지에서 계정을 등록하고 API Key를 생성하기만 하면 됩니다.

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image46.png)

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image47.png)

이 Key는 이후의 모델 호출에 사용됩니다.

### 3.4 에이전트 구축하기

이번 실험은 주로 Trae를 사용하여 코드를 작성합니다. 이 튜토리얼에서 선택한 모델은 Gemini-3-Pro-Preview입니다. 전체 사고 방식은, 새 프로젝트를 생성한 후 아래의 완전한 프롬프트를 대화 상자에 복사하여 입력하고, API KEY를 단계적으로 교체한 뒤 코드를 실행해 테스트를 완료하는 것입니다.

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image48.png)

#### 단계 1️⃣: Gradio Blocks 기본 프레임워크와 인터페이스 레이아웃

이 단계에서 우리의 주요 목표는 전체 에이전트를 위한 "외관"을 먼저 구축하여, 프론트엔드 페이지 디자인을 구현하는 것입니다. 아래 프롬프트를 Trae 대화 상자에 복사해 구현하면, 로컬 URL(보통 http://127.0.0.1:7860)을 얻어 인터페이스를 확인하고 구현 결과를 검증할 수 있습니다.

```Plain
모듈 1: Gradio Blocks 기본 프레임워크와 인터페이스 레이아웃
1. 작업 목표
· Gradio 4.0.0+ Blocks 레이아웃 기반으로 「LLM+Nanobanana text-to-image」 프로젝트의 기본 인터페이스를 구현합니다. 고정된 좌우 분할 레이아웃을 엄격히 준수하고, 모든 UI 컴포넌트를 초기화하며 올바른 초기 상태를 설정합니다.

2. 기술 스택 요구 사항
· Gradio 4.0.0+ Blocks 모드로 개발해야 합니다. Interface 모드 사용 금지.
· 의존성: gradio>=4.0.0, pillow>=10.0.0 (가져오기만 하고, 이미지 처리 로직은 아직 구현 안 함).
· 코드는 완전히 실행 가능한 Python 파일로, 필요한 모든 import 문을 포함해야 합니다.

3. 인터페이스 레이아웃 규칙 (핵심 제약 사항)
· 전체 레이아웃:
페이지 제목: LLM 기반 text-to-image 전체 흐름 도구;
고정 좌우 분할: 왼쪽 60% 너비, 오른쪽 40% 너비. gr.Row와 gr.Column으로 비율 제어 구현.
· 왼쪽 60% (프롬프트 생성 흐름 영역) 컴포넌트 목록:
input_text: gr.Textbox, label「입력 텍스트 (튜토리얼 단락 / 그림 그리기 지시)」, lines=6, placeholder「삽화가 필요한 튜토리얼 텍스트 또는 직접 그리기 지시를 입력하세요...」;
identify_intent_btn: gr.Button, value="의도 식별", 초기 상태 활성화;
intent_status: gr.Textbox, label「의도 유형 / 처리 상태」, lines=2, interactive=False, 초기값「의도 미식별」;
system_prompt: gr.Textbox, label「System Prompt (글 삽화 의도만 편집 가능)」, lines=4, interactive=False, placeholder「LLM 프롬프트 생성 제약 규칙...」;
confirm_prompt_btn: gr.Button, value="이미지 생성 프롬프트 확인", interactive=False (초기 비활성화로 오조작 방지);
generation_prompt: gr.Textbox, label「이미지 생성 프롬프트 (편집 가능)」, lines=3, interactive=True, 초기값 공백, placeholder「생성된 영어 이미지 생성 프롬프트가 여기에 표시되며, 수동 수정 가능...」.
· 오른쪽 40% (Nanobanana 이미지 생성 기능 영역) 컴포넌트 목록:
ref_image: gr.Image, label「참고 이미지 (선택 사항, image-to-image)」, type=filepath, height=300, 업로드 허용;
generate_btn: gr.Button, value="이미지 생성", interactive=False (초기 비활성화 — 프롬프트 없으면 클릭 불가);
result_image: gr.Image, label「생성 결과」, type=pil, height=300, 초기 공백, interactive=False.

4. 인터랙션 로직 요구 사항
· 모든 컴포넌트의 interactive 초기 상태는 위의 설정에 따르며, 이후 함수로 동적 업데이트됩니다;
· 버튼 비활성화 상태는 직관적으로 표시(회색 처리)되어 사용자 오조작을 방지합니다.

5. 출력 요구 사항
· 완전한 Python 코드를 생성하되, 인터페이스 레이아웃과 컴포넌트 초기화만 구현하고 비즈니스 로직은 포함하지 않습니다;
· 코드 주석이 명확하고, 컴포넌트 명명이 실전 버전과 일치합니다 (input_text/identify_intent_btn 등);
· 코드를 바로 실행할 수 있고, 인터페이스 구조가 설명과 완전히 일치합니다.
```

브라우저에서 http://127.0.0.1:7860을 열면 Trae가 우리의 요구 사항대로 다음 웹 페이지를 생성한 것을 확인할 수 있습니다. 요구 사항과 대체로 일치하므로 다음 생성 단계로 진행할 수 있습니다.

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image49.png)

#### 단계 2️⃣: LLM 의도 식별 모듈 (SiliconFlow API)

일상적으로 VLM으로 그림을 그릴 때 다음 세 가지 일반적인 입력 상황이 있습니다.

1. 무의미한 내용. 예를 들어 "안녕하세요", "오늘 밥 먹었어요?" 등은 그에 해당하는 그림을 그릴 수 없습니다.
2. 글/긴 텍스트. 글자 수가 많고, 예를 들어 구조를 갖춘 200자 정도의 글. 글의 구조와 내용을 먼저 이해한 후, 이 문단을 전체적으로 요약할 수 있는 그림을 어떻게 생성할지 고려해야 합니다.
3. 직접 그리기 지시. 예를 들어 "목욕하는 개를 그려 주세요" 등, 요구 사항이 이미 매우 구체적으로 설명되어 있어 바로 이미지를 생성할 수 있습니다.

앞서와 마찬가지로, 아래 프롬프트를 Trae 대화 상자에 복사해 구현하고, 앞 단계에서 발급받은 API를 입력합니다.

```Plain
모듈 2: LLM 의도 식별 모듈 (SiliconFlow API)
1. 작업 목표
이미 구현된 Gradio 인터페이스를 기반으로, 「의도 식별」 버튼에 클릭 로직을 추가합니다. SiliconFlow API를 호출하여 의도 식별을 완료하고, 컴포넌트 상태를 연동합니다.

2. 기술 스택 요구 사항
Gradio 4.0.0+ Blocks 기반;
의존성: requests>=2.31.0, openai;
완전히 실행 가능한 Python 파일을 출력합니다 (모듈 1 인터페이스 + 이 모듈 로직 포함).

3. 핵심 비즈니스 규칙 (절대 어긋나지 말 것)
· 의도 분류 규칙 (3가지만, 엄격하게 숫자 + 설명 반환)
1 = 무의미한 내용: 잡담, 인사, 무관한 대화만 해당. 어떠한 그림 그리기나 삽화 요구도 없음 (예: "안녕하세요" "오늘 밥 먹었어요");
2 = 글 / 긴 텍스트 삽화 필요: 사용자가 완전한 글, 튜토리얼, 단락, 설명적 텍스트를 입력. 내용이 서술/설명/해설 위주. 이 내용에 대한 삽화 생성 의도를 내포. 사용자가 명시적으로 "이 글에 삽화를 넣어 줘"라고 말할 필요 없음;
3 = 직접 그리기 지시: 사용자가 짧고 명확한 그림 그리기 명령을 입력. 긴 텍스트 배경 없음. 특정 내용을 그려 달라는 직접 요청 (예: "Apple 스타일의 고양이를 그려 줘").
· LLM 호출 제약 사항 (실전 버전 템플릿 통합)
인터페이스 주소: https://api.siliconflow.cn/v1/chat/completions;
모델: Qwen/Qwen2.5-7B-Instruct;
temperature=0.1;
통일 정의 코드:
python
실행
LLM_BASE_URL = "https://api.siliconflow.cn/v1"
LLM_API_KEY = ""  # 사용자가 직접 교체
LLM_MODEL = "Qwen/Qwen2.5-7B-Instruct"# 실전 검증된 의도 식별 템플릿 (코드에 고정)
INTENT_PROMPT_TEMPLATE = """사용자가 입력한 텍스트의 의도를 식별하고, 아래 3가지 결과 중 하나만 반환하세요 (형식: 숫자 + 한국어 설명):
1 = 무의미한 내용; 2 = 글 / 긴 텍스트 삽화 필요; 3 = 직접 그리기 지시.

사용자 입력: {user_input}

식별 결과:
결과의 숫자와 설명만 추출하여 반환하고, 추가 내용은 금지합니다."""

4. 컴포넌트 연동 규칙
· 결과가 1인 경우: intent_status에 「1 = 무의미한 내용: 그림 그리기 요구 없음」 표시. system_prompt 비활성화 유지, confirm_prompt_btn 비활성화;
· 결과가 2인 경우: intent_status에 「2 = 글 / 긴 텍스트 삽화 필요: 입력 내용에 대한 삽화 생성」 표시. system_prompt 활성화 후 기본 규칙 채움, confirm_prompt_btn 활성화;
· 결과가 3인 경우: intent_status에 「3 = 직접 그리기 지시: 지시에 따라 이미지 생성」 표시. system_prompt 비활성화 후 기본 규칙 채움, confirm_prompt_btn 활성화.

5. 예외 처리
API 예외, 파싱 예외 모두 친화적인 메시지를 제공하고, 충돌 없이 컴포넌트를 초기 상태로 복원합니다.

6. 출력 요구 사항
완전히 실행 가능한 코드를 생성합니다. LLM_API_KEY만 교체하면 바로 사용 가능하고, 로직이 명확하며 주석이 완전하고, 의도 식별 템플릿은 실전 버전을 엄격히 사용합니다.
```

이전의 http://127.0.0.1:7860 주소를 새로고침하여 세 가지 상황을 올바르게 감지하는지 테스트합니다.

1. 무의미한 내용: "안녕하세요", "감사합니다" 등을 입력해 보면 정상적으로 식별됨을 확인할 수 있습니다.

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image50.png)

2. 글/긴 텍스트: 여기서는 Doubao(中 ByteDance의 AI 챗봇)가 생성한 인공지능 설명 텍스트를 사용했습니다. 직접 쓴 논문 단락으로 테스트해 볼 수도 있습니다.

```Plain
인공지능은 전례 없는 깊이와 폭으로 교육 생태계를 재편하고 있습니다. 적응형 학습 알고리즘을 통해 AI 시스템은 각 학생의 인지 지도를 구축하고, 지식 습득 궤적을 실시간으로 추적하며, 교육 내용의 난이도와 제시 방식을 동적으로 조정할 수 있습니다. 전통적인 교실 환경에서 교사는 종종 다양한 학습 스타일과 능력 수준의 학생 요구를 동시에 충족하기 어렵습니다. 반면 딥러닝 기반의 교육 플랫폼은 인터랙티브 시뮬레이션 실험에서 학생들의 행동 패턴을 분석하고, 양자역학이나 미적분학 같은 복잡한 개념 이해에서의 미묘한 장벽을 식별하며, 정밀한 인지 지원 틀을 제공할 수 있습니다.

고급 자연어 처리 엔진 기반의 가상 튜터는 "프랑스 혁명이 현대 민주주의 제도에 미친 영향을 어떻게 평가할 것인가"와 같은 개방형 질문을 분해할 뿐 아니라, 소크라테스식 대화를 이끌며 비판적 사고를 자극할 수 있습니다. 학생이 기후 변화가 극지방 생태계에 미치는 영향에 관한 논문을 쓸 때, AI 작문 보조 도구는 논증 논리의 엄밀성을 분석하고, 데이터 인용의 최신성 문제를 지적하며, 더 정확한 과학 용어를 제안할 수 있습니다. 특수 교육 분야에서는 컴퓨터 비전 기술로 AI가 자폐 스펙트럼 아동의 사회적 상호작용에서의 비언어적 신호를 식별하고 개입 전략을 조정할 수 있으며, 감성 컴퓨팅 알고리즘은 온라인 학습 시 좌절감을 감지하여 적시에 격려 피드백을 제공하는 데 도움을 줍니다.

그러나 이러한 기술 융합은 일련의 윤리적 딜레마를 야기합니다. 알고리즘 편향은 특정 문화적 배경의 학생을 의도치 않게 소외시킬 수 있으며, 데이터 수집의 투명성 문제는 학문적 개인 정보에 대한 우려를 낳습니다. 자동화된 채점 시스템에 대한 과도한 의존은 교사가 학생의 사고 과정을 심층적으로 이해하는 능력을 약화시킬 수 있습니다. 더 복잡한 것은, AI가 고도로 사실적인 가상 실험실 경험을 생성하기 시작할 때, "실습 경험"의 교육적 가치를 재정의해야 한다는 점입니다. 미래 교육의 패러다임은 인간 교사가 창의력, 공감 능력, 윤리적 판단력 함양에 집중하고, AI 시스템은 지식 전달, 기술 훈련, 개인화 평가를 담당하는 방향으로 진화할 수 있습니다. 이를 통해 기계의 연산 우위를 활용하면서도 인간 교육의 고유한 온기를 보존하는 공생적 교육 생태계를 형성하게 됩니다.
```

마찬가지로 감지 성공!

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image51.png)

3. 직접 그리기 지시: 여기서는 "고양이를 그려 주세요"를 입력했으며, 마찬가지로 정확하게 감지됩니다.

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image52.png)

이로써 두 번째 단계인 의도 식별을 성공적으로 구현했습니다.

#### 단계 3️⃣: 이미지 생성 프롬프트 생성 모듈 (LLM 2차 호출)

의도 식별 후, 글 또는 긴 텍스트의 경우 이미지 생성 프롬프트를 생성하는 매우 중요한 단계가 있습니다. 이것이 바로 이 에이전트의 핵심입니다.

```SQL
모듈 3: 이미지 생성 프롬프트 생성 모듈 (LLM 2차 호출)
1. 작업 목표
의도 식별을 기반으로, 「이미지 생성 프롬프트 확인」 버튼 로직을 구현합니다. LLM을 호출해 텍스트를 이미지 생성에 적합한 영어 시각적 프롬프트로 최적화하고, 편집 상자에 채운 뒤 「이미지 생성」 버튼을 연동합니다.

2. 기술 스택 요구 사항
모듈 2와 동일. 완전한 코드 출력 = 모듈 1 + 모듈 2 + 이 모듈;
모듈 2에 정의된 LLM_BASE_URL, LLM_API_KEY, LLM_MODEL을 공유하고, 새 비밀키를 추가하지 않습니다.

3. 핵심 비즈니스 규칙 (실전 버전 Prompt 조합 로직 통합)
· 프롬프트 생성 입력 규칙 (반드시 엄격히 준수)
이미지 생성 프롬프트 생성은 단순 문자열 연결이 아니라, 표준 Chat 메시지 목록을 구성합니다. 코드 구조는 다음과 같습니다:
python
실행
messages=[# System 역할: 웹 페이지에서 사용자가 최종 확인/편집한 system_prompt 내용{"role": "system", "content": final_system_prompt},# User 역할: 처리할 데이터를 담고 작업 목표를 명확히 함{"role": "user", "content": f"다음 내용에 대한 시각적 프롬프트를 생성해 주세요:\n\n{user_input}"}]
의도가 2인 경우: System 내용은 사용자가 편집한 system_prompt 최종 버전을 사용합니다;
의도가 3인 경우: System 내용은 비활성화 상태에서 채워진 기본 규칙을 사용합니다.
user_input은 사용자가 input_text 상자에 처음 입력한 원본 텍스트입니다.
· 실전 검증된 System Prompt 사전 설정 (코드에 고정)
python
실행
SYSTEM_PROMPT_DEFAULT = """당신은 지금 NanoBanana 이미지 생성 프롬프트를 생성하는 보조 도구입니다.
제 내용에 따라 처리해야 합니다. 이 이미지의 역할은 해당 단락이 무엇을 설명하는지 전달하고, 이 단락의 전체적인 맥락과 의미를 독자에게 알리는 것입니다.
PPT처럼 설명이 있을 수 있습니다 (예: 좌측 상단에 핵심 관점 표시, 우측 하단에 데이터 표시).
디자인 스타일 요구 사항: 심플함, Apple 디자인 철학 (Apple Design Philosophy).
제약 사항: NanoBanana가 사용할 수 있는 영어 프롬프트만 직접 반환하고, 어떠한 설명, 접두어, 불필요한 군말도 반환하지 마세요."""
· LLM 호출 제약 사항
모듈 2와 동일한 LLM_BASE_URL, LLM_API_KEY, LLM_MODEL을 공유합니다;
temperature=0.7 (프롬프트의 창의성과 적합성 보장);
max_tokens=200 (출력 길이 제한, 프롬프트 제약에 맞춤);
위의 표준 Chat 메시지 목록 구조를 엄격히 사용하고, 문자열 연결 금지.
· 입출력 예시 (핵심 참고)
입력 예시 1 (글 삽화 의도): 원본 텍스트: 「AI가 교육을 어떻게 바꾸는가: 인공지능 기술의 발전으로 교사의 역할이 지식 전달자에서 안내자로 변했습니다. AI 보조 도구는 학생의 개인화 학습을 보조하고, 교실에서의 인간-기계 협업이 일상화되고 있습니다.」최종 System Prompt: SYSTEM_PROMPT_DEFAULT (수정 없음) 예상 출력: "Minimalist illustration, Apple Design Philosophy, 1024x1024. Top left shows 'AI + Education' core concept, bottom right shows data of teacher-student-AI collaboration, soft color palette, clean lines, no redundant elements."
입력 예시 2 (직접 그리기 지시): 원본 텍스트: 「Apple 스타일의 고양이를 그려 줘. MacBook 옆에 앉아 있는 모습으로」최종 System Prompt: SYSTEM_PROMPT_DEFAULT (비활성화 상태) 예상 출력: "Minimalist cat, Apple style, 1024x1024, sitting next to a silver MacBook, clean white background, soft shadows, geometric shapes, no extra details."
· 프롬프트 출력 강제 제약 사항
순수 영어, 한국어 없음;
Apple Design Philosophy/Apple style + 1024x1024 반드시 포함;
길이 50–200 자, 코드 내 검증;
추가 설명, 접두어, 군말 없음. 프롬프트 자체만 반환.

4. 컴포넌트 연동 규칙
생성 성공: 프롬프트를 generation_prompt 상자에 채우고, generate_btn 활성화. intent_status에 「프롬프트 생성 성공, 수정 후 이미지 생성 가능」 추가;
생성 실패: 구체적인 이유 안내 (예: API 호출 실패, 길이 미달). generate_btn 비활성화 유지, generation_prompt 상자 공백;
사용자가 generation_prompt 상자를 수동으로 수정/삭제:
삭제 시 자동으로 generate_btn 비활성화;
내용이 있으면 generate_btn 활성화 유지.

5. 예외 처리
API 호출 실패: 「프롬프트 생성 실패: {구체적인 오류 정보}」 친화적 안내, 충돌 없음;
프롬프트 검증 실패: 명확한 이유 안내 (예: "Apple style 미포함", "길이 40자만"), 재시도 허용;
응답 파싱 실패: 「LLM 반환 결과를 파싱할 수 없습니다. 다시 시도하세요」 안내.

6. 출력 요구 사항
완전히 실행 가능한 코드. LLM_API_KEY만 교체하면 사용 가능;
코드 구조 명확, 주석 완전, 인터페이스 깔끔하고 간결;
표준 Chat 메시지 목록 구조를 엄격히 구현하고, 파라미터와 예시 로직 일치;
프롬프트 길이와 내용 검증 로직 포함, 오류 안내 친화적.
```

마찬가지로 두 번째 단계의 텍스트를 복사해 감지합니다.

주목할 점은, 여기서 사전 설정한 이미지 생성 프롬프트의 System Prompt는 다음과 같습니다.

> 당신은 지금 NanoBanana 이미지 생성 프롬프트를 생성하는 보조 도구입니다.
> 제 내용에 따라 처리해야 합니다. 이 이미지의 역할은 해당 단락이 무엇을 설명하는지 전달하고, 이 단락의 전체적인 맥락과 의미를 독자에게 알리는 것입니다.
> PPT처럼 설명이 있을 수 있습니다 (예: 좌측 상단에 핵심 관점 표시, 우측 하단에 데이터 표시).
> 디자인 스타일 요구 사항: 심플함, Apple 디자인 철학 (Apple Design Philosophy).
> 제약 사항: NanoBanana가 사용할 수 있는 영어 프롬프트만 직접 반환하고, 어떠한 설명, 접두어, 불필요한 군말도 반환하지 마세요.

다른 사전 설정 템플릿으로 교체하려면, 앞의 프롬프트 안에서 수정하거나 Trae에서 대화로 직접 수정할 수 있습니다.

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image53.png)

하위 코드 수정 외에도, 웹 페이지에서 빠르게 편집할 수 있습니다. 예를 들어 "앞에 Pic Prompt를 추가해 줘"라고 입력하면, 새로 생성된 프롬프트 앞에도 해당 내용이 포함된 것을 볼 수 있습니다. 이 설계는 이미지 생성 프롬프트의 System Prompt를 빠르게 수정하고, 스타일을 신속하게 전환할 수 있도록 돕기 위한 것입니다.

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image54.png)

#### 단계 4️⃣: Nano Banana text-to-image / image-to-image 모듈

드디어 마지막 단계입니다. 이미지 생성 모델을 연결하지 않으면 완전한 에이전트가 아닙니다!

```Bash
모듈 4: Nanobanana text-to-image / image-to-image 모듈 (최종 버전)
1. 작업 목표
「이미지 생성」 버튼 로직을 구현합니다. 실제 Nanobanana API를 호출하여 text-to-image / image-to-image를 지원하고, Base64를 파싱하여 이미지를 표시합니다.

2. 기술 스택 요구 사항
Gradio 4.0.0+ Blocks 기반;
의존성: requests, pillow, base64, io, re;
완전한 코드 = 모듈 1+2+3 + 이 모듈.

3. 핵심 API 설정 (실전 검증 고정)
고정 코드 설정:
python
실행
# 코드에 고정된 API 설정
NANOBANANA_API_URL = "https://api.zyai.online/v1/chat/completions"
NANOBANANA_MODEL = "gemini-2.5-flash-image"
NANOBANANA_API_KEY = ""  # 사용자가 직접 교체
인증 방식: Header Authorization: Bearer {NANOBANANA_API_KEY}.

4. 이미지 전처리 요구 사항 (반드시 구현) image_to_base64_data_uri(ref_image_path) 함수 구현. 핵심 로직:
PIL 이미지를 PNG 형식으로 변환;
1024x1024 해상도로 자동 리사이즈;
투명 채널을 흰색 배경으로 변환;
Base64로 인코딩. 반환 형식: data:image/png;base64,...

5. 요청 구성 규칙 (실전 버전 분기 로직 엄격히 준수)
· 핵심 함수 정의 generate_image(prompt, ref_image_path) 함수 구현:
입력 파라미터: prompt (generation_prompt 상자 내용), ref_image_path (ref_image에 업로드된 파일 경로);
반환: PIL Image (result_image에 표시) 또는 오류 안내.
· 로직 분기 1: 순수 text-to-image (ref_image_path가 비어 있음)
python
실행
messages = [{"role": "user", "content": prompt}]
· 로직 분기 2: image-to-image (ref_image_path에 값 있음)
python
실행
# 먼저 이미지 전처리 함수 호출
image_base64 = image_to_base64_data_uri(ref_image_path)
messages = [{"role": "user","content": [{"type": "text", "text": prompt},{"type": "image_url", "image_url": {"url": image_base64}}]}]

6. 응답 파싱 요구 사항 (두 가지 형식 호환 필수) choices[0].message.content에서 이미지 Base64를 추출합니다. 지원 형식:
구조화된 JSON 응답의 image_url 필드;
Markdown 형식 
;
Base64 인코딩을 통일 추출하고, 디코딩 후 PIL Image로 변환하여 반환합니다.

7. 컴포넌트 연동 및 예외 처리
생성 성공: PIL Image를 result_image에 표시. intent_status에 「이미지 생성 성공」 안내;
생성/파싱/업로드 실패: intent_status에 명확한 텍스트 안내 표시 (예: "Base64 파싱 실패", "API 호출 타임아웃"). 충돌 없음.

8. 출력 요구 사항
완전히 실행 가능한 코드. LLM_API_KEY와 NANOBANANA_API_KEY만 교체하면 바로 실행 가능하고, 전체 흐름 사용 가능, 분기 로직이 실전 버전과 엄격히 일치합니다.
```

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image55.png)

정말 감격스럽네요! 마침내 이 에이전트의 첫 번째 이미지를 성공적으로 생성했습니다. 생성된 이미지를 자세히 보면, 텍스트와 프롬프트와 일치합니다. 이로써 여러분은 기본적으로 자신만의 에이전트를 구현한 것입니다!

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image56.png)

image-to-image 기능도 추가했습니다. 좋아하는 이미지를 업로드하면 AI가 스타일을 자동으로 참고합니다.

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image57.png)

참고로, 앞 단계에서 생성된 프롬프트는 웹 페이지에서도 편집 가능하며, 최종적으로 버튼을 클릭하는 시점의 프롬프트가 기준이 됩니다. 여기서 "a cute cat"으로 변경해도 최종 생성 이미지는 귀여운 고양이만 나옵니다.

## 제4장: 마무리

![](../../../../zh-cn/stage-2/frontend/lovart-assets/images/image58.png)

**드디어 다 썼습니다.**

솔직히 마지막 줄을 쓰고 나서 저 자신도 긴 한숨을 내쉬지 않을 수 없었는데, 처음부터 이 과정을 함께 따라온 여러분은 더 말할 것도 없겠죠. 이 전체 흐름을 완전히 실행해 낸 것 자체가 이미 대단한 일입니다. 직접 손을 키보드에 얹고 하나하나 완성했다는 것을 증명한 셈이니까요. 정말 훌륭합니다 🎉 🥳 👏

이 콘텐츠를 작성하는 내내 저는 한 가지 생각을 했습니다. 우리는 결국 무엇을 남기려 하는가? 답은 사실 모델 이름, 파라미터, 또는 어떤 고정된 공식이 아닙니다. 여러분이 천천히 하나의 감각을 키워 가도록 하는 것입니다. 어떤 일은 AI에게 안심하고 이해와 계획을 맡길 수 있고, 어떤 부분에서는 여러분만 방향을 결정하면 된다는 그 감각 말입니다. 이 역할 분담이 자리를 잡기만 하면, 원래는 복잡해 보였던 수많은 생성 흐름들이 자연스럽게 풀리기 시작합니다.

돌아보면, 이 길은 사실 그리 복잡하지 않습니다. 해결하려는 문제를 명확히 파악하고, 긴 텍스트를 언어 모델에게 맡겨 분해하게 하고, 정리된 시각적 의도를 이미지 모델에게 넘겨 표현하게 하고, 마지막으로 이 전체 흐름을 나만의 작은 보조 도구로 캡슐화하는 것입니다. 여기까지 오셨다면, 여러분은 이미 "모델을 사용하는 것"을 넘어 장기적으로 함께 일할 수 있는 시스템을 구축하는 단계로 들어선 것입니다. 그리고 이것이 바로 이 튜토리얼이 여러분에게 전달하고 싶었던 것입니다.

하지만 여러분은 이미 정말 잘 해내셨습니다! 여기까지 배운 여러분은 Vibe Coding에 대한 초보적인 감각을 갖추었다고 믿습니다. 잠깐 쉬면서 스스로에게 작은 휴가를 선물해 주세요!

<RelatedArticlesSection
  title="관련 글"
  description="'소재 생성'을 실제 제품 흐름에 연결하려면, 다음 챕터를 계속 학습하세요."
  :items="relatedArticles"
/>
