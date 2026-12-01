# EP.12 手表睡眠 · 人物参考图 prompt（给 GPT 生图用）

做法和 EP.07、EP.11 一样：GPT 生成参考图，我从图里量出轮廓，**自己画**进片子，不直接贴照片。
手表、手机、电极、被子都由我来画（它们要动、要做成玻璃质感），所以**图里不要出现这些东西**。
人保持真人皮肤（黄种人肤色、扁平柔和明暗），和 EP.07、EP.11 同一个人的感觉。

## 怎么用
1. 上传 EP.07 的基础图作参考：`07-shoubiaolvguang/assets/people/arm-top.webp`，用「同一个人、同样画风」生成。
2. 输出 PNG、透明背景（不行就用纯色浅灰底，我来抠）。尺寸 1536×1024。
3. 生成好直接发到对话里。用了 AI 生成的图，发布时勾选「内容由 AI 生成」。

## 用在哪
| 图 | 用在 | 秒数 |
|---|---|---|
| ① 侧躺在枕头上的头和肩（侧脸，闭眼） | 「医院测睡眠，要在头上贴电极」；镜头从头沿胳膊滑到手腕 | 2.75–7.0 |
| ② 左前臂平放、手腕朝上翻起（抬手看表） | 开头抬手看表、结尾闭环；做梦那拍手腕摊着不动 | 0–2.75、31.25–33.75、42.75–47.75 |
| ③ 躺着单手举手机（只要手和前臂） | 「躺着不动刷手机」 | 40.25–42.75 |

②如果 EP.07 的 `arm-top.webp` 能直接用，就不用再生成。

---

## ① 侧躺的头和肩
```
Use the same illustration style and the same skin tone as the reference image. Draw a young East Asian woman lying on her side, asleep, seen exactly from the side (profile view), only the head, neck and the top of the shoulder. Her head faces the LEFT edge of the canvas, eyes closed, relaxed calm face, short simple dark hair tied back so the forehead, temple and the area behind the ear are clearly visible (electrodes will be added there later). The head is about 45% of the canvas height, centred slightly left. Nothing under the head: no pillow, no bed, no blanket. Warm natural East Asian skin tone (around #EBCBA5, shadows around #D6AD84), soft gradient shading, clean flat colours, no dense texture. Not a photo, not a 3D render, not a cartoon. Transparent background. No electrodes, no wires, no text, no watermark, no logos, no jewellery.
```

## ③ 躺着举手机的手
```
Use the same illustration style, the same skin tone and the same hand as the reference image. Draw only a young East Asian woman's right hand and forearm, seen from the side, as if she is lying on her back in bed and holding a smartphone above her face. The forearm comes in from the BOTTOM-RIGHT edge of the canvas, the wrist is still and relaxed, the hand holds an EMPTY transparent rectangle (the phone, about 18% of the canvas width and 40% of the canvas height) by its two long sides: thumb on the near side, fingers curved behind it. Leave the rectangle completely empty, it will be added later. Five fingers, anatomically correct, clear knuckles and fingertips, short natural nails. Bare hand and wrist: no watch, no bracelet, no ring, no sleeve. Warm natural East Asian skin tone (around #EBCBA5, shadows around #D6AD84), soft gradient shading. Not a photo, not a 3D render, not a cartoon. Transparent background. No phone, no bed, no text, no watermark, no logos.
```

## 生成后请检查
- 和 EP.07、EP.11 是不是同一个人的感觉（肤色、手指粗细、画风）。
- ① 额头、太阳穴、耳后露出来（要贴电极）；脸朝左。
- ③ 空位里什么都没有；手腕上没有表（表我来画）。
- 图里没有文字、品牌、水印。
