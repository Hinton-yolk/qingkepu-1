# FACTS · 自由短片 01「一个字」

| # | 片中说法 | 事实 / 估算 | 来源 |
|---|---|---|---|
| 0 | 「1400 亿次计算」的口径 | 「次」指运算次数（乘法、加法各算 1 次），和「1 秒近 1000 万亿次」（FLOPS）同口径。1 个乘加（FMA）= 2 次运算，所以每个字约 700 亿次乘加 = 1400 亿次运算；不能写成「1400 亿次乘加」（审核 2026-12-01 指出） | 同第 2、4 条 |
| 1 | AI 每打出一个字，要把整个模型算一遍 | 稠密 Transformer 生成每个 token 都要做一次完整的前向计算，所有参数都参与。MoE 模型只激活部分参数，所以片中注明「稠密模型」 | Kaplan et al. 2020, *Scaling Laws for Neural Language Models*, arXiv:2001.08361, §2.1 |
| 2 | 每个参数：乘一次，加一次 | 前向计算量 C_forward ≈ 2N + 2·n_layer·n_ctx·d_attn（Eq. 2.2）。2N 来自每个权重做一次乘加（multiply-accumulate = 1 次乘 + 1 次加）。第二项是注意力随上下文长度增加的部分，上下文不太长时占比小 | 同上，Table 1、Eq. 2.2 |
| 3 | 约 1400 亿次 | **估算**：假设 700 亿参数的稠密模型（如 Llama 3 70B），2 × 700 亿 = 1400 亿次。严格说 N 指非嵌入参数（约 680 亿），且未计入注意力项和输出层，所以写「约」。单位是 token（模型的文字单位），片中简化成「一个字」并加注 | 估算；Llama 3 70B 参数量见 Meta, *The Llama 3 Herd of Models*, arXiv:2407.21783 |
| 4 | AI 芯片一秒近 1000 万亿次 | NVIDIA H100 SXM：FP16 Tensor Core 1,979 TFLOPS（**含结构化稀疏**），稠密约 989 TFLOPS ≈ 989 万亿次/秒。片中写「近 1000 万亿次」并加注「H100 · FP16 稠密 · 峰值」 | NVIDIA H100 产品页 / datasheet（https://www.nvidia.com/en-us/data-center/h100/）：规格表 FP16 Tensor Core「1,979 teraFLOPS*」，脚注「* With sparsity」；datasheet 另注明不含稀疏时规格为其一半。稠密值 989.4 TFLOPS 亦见 Hopper 架构白皮书规格表 |
| 5 | 芯片画面里 132 个计算块 | H100 SXM5 启用 132 个 SM（完整 GH100 为 144 个）。画面是示意，不是真实版图 | NVIDIA Hopper Architecture In-Depth（developer.nvidia.com/blog/nvidia-hopper-architecture-in-depth/） |
| 6 | 二十多万个乘加，同时进行 | H100 SXM5：132 个 SM × 每 SM 每时钟周期 2048 次稠密 FP16 乘加（4 个第四代 Tensor Core）= 270,336 次 / 周期；× 2 次运算 × 1.83 GHz ≈ 989 TFLOPS，与官方稠密峰值吻合 | NVIDIA H100 Tensor Core GPU Architecture 白皮书；Hopper In-Depth 博客 |

**类比 / 简化说明（片中加注）**
- 「一个字」= 一个 token 的简化。
- 计算块、层、点阵都是示意，颜色为示意。
- 峰值算力是理论上限；真实生成速度通常受显存带宽限制，片中不由 1400 亿和 1000 万亿推算「每秒几个字」。

