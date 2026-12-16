import { app } from "/scripts/app.js";
import { api } from "/scripts/api.js";
import * as SMP from "./monitor_core.mjs";

const NODE_NAME = "MossImageAIO";
const STATE_PROP = "aioStudioState";
const SESSION_IMGS = new Map();
const DEFAULT_STATE = {
  model: "", isGGUF: false, isDiffusion: true,
  clip: "", isClipGGUF: false, isClipStd: true, vae: "", turboLora: "None", turboLoraWeight: 1.0, turboLoraOn: true,
  loras: [
    { name: "None", weight: 1.0, on: false },
    { name: "None", weight: 1.0, on: false },
    { name: "None", weight: 1.0, on: false },
  ],
  mpx: 1.0, batch: 1, format: "9:16", mult: 16, width: 768, height: 1344,
  sampler: "euler", steps: 8, cfg: 1.0, denoise: 1.0,
  grainOn: false, grainIntensity: 0.05, grainScale: 3, grainTemp: 0, grainVignette: 0.15,
  seedvr2On: false, svrModel: "", svrVae: "", svrScale: 2.0, svrTile: 512, svrColor: "lab",
  slgOn: false, slgDouble: "", slgSingle: "22", slgStart: 0.0, slgEnd: 0.5,
  shiftOn: false, shiftVal: 5.0, shiftSampling: "flow",
  clearVram: true, clearRam: false,
  scheduler: "simple", prompt: "", negPrompt: "", promptStyle: "",
  llmMaxLen: 320, llmTemp: 0.7, llmSystemPrompt: "", refImage: null,
  seed: 1, seedFix: false, seedRandom: true,
  seedHistory: [],
  saveFormat: "PNG", saveMode: "Save", savePrefix: "ComfyUI",
  saveAddDate: false, saveAddModel: false, saveAddSeed: false, saveMeta: true,
  comparePos: 50,
  themeStyle: "obsidian", accentColor: "#f66744", lang: "ru",
  lastFinImg: null, lastBefImg: null, lastAftImg: null,
  batchFinImgs: [], batchBefImgs: [], batchAftImgs: [], batchIdx: 0,
  genHistory: [],
  layoutOn: true, layoutBg: true, layoutDraft: null, viewTab: "save",
  cam3dOn: false, cam3dYaw: 25, cam3dPitch: 15, cam3dDist: 1.0, cam3dRoll: 0,
};
const AIO_I18N = {
  ru: {
    tagDate: "📅 Дата", tagModel: "🧠 Модель", tagSeed: "🎲 Seed", tagMeta: "🏷 Meta",
    model: "Model", clip: "CLIP", vae: "VAE", turboLora: "Turbo LoRA", loras: "LoRAs",
    mpx: "MPX", batch: "Кол-во", format: "Формат", width: "Ширина", height: "Высота", mult: "Кратность",
    sampler: "Sampler", scheduler: "Scheduler", step: "Шаги", cfg: "CFG", denoise: "Шум",
    grain: "Плёночное Зерно", intensity: "Intensity", scale: "Scale", temp: "Temp", vignette: "Vignette",
    seedvr2: "SeedVR2", svrModel: "SeedVR2 Model", svrVae: "SeedVR2 VAE", tile: "Tile", colorFix: "Color Fix",
    slg: "SLG (Skip Layer)", doubleLayers: "Double Layers", singleLayers: "Single Layers", startPct: "Start %", endPct: "End %",
    flowShift: "Flow Shift", shift: "Shift", sampling: "Sampling",
    clearCache: "Очистка кэша", freeVram: "Free VRAM", freeRam: "Free RAM", resetPeak: "Reset peak",
    refTitle: "Референс", refDrop: "Перетащите фото или нажмите 📁", refDesc: "✨ Описать",
    prompt: "ПРОМТ", promptPh: "Введите ваш промпт...",
    sysPrompt: "СИСТЕМНЫЙ ПРОМТ", stylesBtn: "Стили", styleClear: "Без стиля",
    st_iphone: "Айфон", st_realism: "Реализм", st_dramatic: "Драматик",
    st_cyberpunk: "Киберпанк", st_pixelart: "Пиксель арт", st_oilpaint: "Мазки маслом",
    st_pencil: "Карандаш", st_cinematic: "Кинокадр", st_anime: "Аниме",
    st_noir: "Нуар", st_watercolor: "Акварель", st_render3d: "3D Рендер",
    st_cartoon: "Мультфильм", st_steampunk: "Стимпанк", st_retro: "Ретро",
    st_pinup: "Пин-ап", st_popart: "Поп-арт", st_fantasy: "Фэнтези",
    st_bw: "Ч/Б", st_lowkey: "Тёмный ключ", st_highkey: "Светлый ключ",
    st_macro: "Макро", st_fisheye: "Фишай", st_comic: "Комикс",
    st_tiltshift: "Тилт-шифт", st_doubleexp: "Двойная эксп.", st_polaroid: "Полароид",
    st_studio: "Студийный", st_clay: "Пластилин", st_graffiti: "Граффити",
    st_neon: "Неон", st_artdeco: "Ар-деко", st_renaissance: "Ренессанс",
    st_poster: "Сов. плакат", st_gothic: "Готика", st_minimal: "Минимализм",
    st_ukiyoe: "Укиё-э", st_embroidery: "Вышивка", st_darkfantasy: "Тёмн. фэнтези",
    st_vhs: "Хоррор / VHS", st_sticker: "Стикер", st_blueprint: "Блюпринт",
    runGen: "▶ Запустить генерацию", negPrompt: "Негативный Промт", negPh: "Негативный промпт (необязательно)...",
    seed: "Seed", fix: "Fix", random: "Random", histSeed: "История Seed",
    totTime: "Общее время", genTime: "Генерация кадра", livePrev: "Окно предпросмотра",
    saveImg: "Save Image", savePrev: "Готовое изображение (Save Image)",
    fmt: "Формат", mode: "Режим", prefix: "Префикс", upscale: "⚡ Апскейл", noPhoto: "Нет фото",
    genHist: "🕒 История генераций",
    cmpTitle: "Сравнение: До / После", cmpBefore: "ДО (Raw)", cmpAfter: "ПОСЛЕ (Grain / SeedVR2)",
    palette: "Цветовая палитра", language: "Язык интерфейса",
    errTitle: "Ошибка студии", warnTitle: "Внимание", okTitle: "Готово",
    errNoModel: "Не выбрана основная модель (Model) в левой колонке.",
    errNoClip: "Не выбран текстовый энкодер (CLIP) в левой колонке.",
    errNoVae: "Не выбран VAE (или режим Baked / Auto) в левой колонке.",
    errOom: "Недостаточно видеопамяти (VRAM). Попробуйте уменьшить MPX / Batch или нажмите Free VRAM.",
    errCopied: "Текст ошибки скопирован",
    errNotMossModel: "Выбранная модель не относится к архитектуре MOSS-Image! Эта студия работает только с моделями MOSS.",
    errNotMossClip: "Выбранный CLIP не поддерживает архитектуру MOSS-Image! Выберите текстовый энкодер Qwen / MOSS.",
    errNotMossVae: "Выбранный VAE не совместим с архитектурой MOSS-Image! Используйте flux2-vae или Baked / Auto.",
    errMismatchGguf: "Выбранный файл не соответствует переключателю GGUF / DIFFUSION (CLIP).",
    errTensorShape: "Ошибка архитектуры MOSS-Image: выбранная модель, CLIP или VAE не поддерживают формат MOSS.",
    errNotSeedvr2: "Неверная модель или VAE в настройках SeedVR2! Выберите модель апскейлера seedvr2_... и соответствующий VAE.",
    tip_model: "Основная диффузионная модель MOSS-Image. Переключатель GGUF фильтрует квантованные модели (.gguf) для экономии видеопамяти, DIFFUSION — стандартные модели (.safetensors).",
    tip_clip: "Текстовый энкодер и встроенная LLM (Qwen / MOSS). Переводит промпт в эмбеддинги, а также используется для кнопок «✨ LLM» и «✨ Описать» по референсу.",
    tip_vae: "Декодер латентного пространства в изображение. Для MOSS-Image используйте flux2-vae или режим Baked / Auto (если VAE вшит в чекпоинт).",
    tip_dims: "MPX задаёт общую площадь кадра в мегапикселях (1.0 MPX ≈ 1024×1024). Кратность выравнивает стороны (для MOSS/Flux2 рекомендуется 16 или 32). Прямоугольник ниже можно тянуть за края.",
    tip_sampler: "Sampler и Scheduler определяют алгоритм шумоподавления. Для Turbo-режима MOSS оптимальны euler + simple при 6–8 шагах и CFG 1.0.",
    tip_grain: "Процедурное плёночное зерно Перлина поверх готового кадра. Позволяет добавить фактуру плёнки, сдвинуть цветовую температуру (теплее/холоднее) и добавить виньетку.",
    tip_seedvr2: "Нейросетевой апскейлер SeedVR2. Увеличивает разрешение и дорисовывает мелкие детали. Tile разбивает кадр на плитки для экономии VRAM, Color Fix сохраняет исходные цвета.",
    tip_slg: "Skip Layer Guidance — временный пропуск выбранных слоёв DiT на этапе генерации. Повышает контраст, чёткость мелких деталей и уменьшает «мыльность».",
    tip_flow: "Flow Shift (ModelSamplingAuraFlow) смещает расписание шума для Flow-моделей. Значения 5.0–7.0 улучшают композицию и общую структуру сцены.",
    tip_cache: "Автоматическая выгрузка моделей из видеопамяти (VRAM) и очистка системной памяти (RAM) сразу после завершения генерации.",
    tip_llm: "Встроенный генератор промптов на базе выбранного Qwen CLIP. «✨ LLM» превращает короткую идею в подробный промпт, а «✨ Описать» составляет описание по загруженному референс-фото.",
    tip_layout: "Визуальная разметка зон для MOSS-Image (object, character, text). Рамки можно двигать прямо на мини-канвасе, очистить кнопкой 🗑 или открыть подробный редактор через «⛶ Развернуть». ⚠️ Экспериментальная функция: при конфликте с текстовым промптом или модулем 3D Camera может выдавать неверные результаты.",
    tip_cam3d: "3D-видоискатель ракурса камеры: ЛКМ — вращение (Yaw/Pitch), колесо — дистанция (Dist), средняя/правая кнопка — наклон (Roll), ↺ — сброс, «⛶ Развернуть» — полный 3D-пульт. ⚠️ Экспериментальная функция: при конфликте с текстовым промптом или разметкой Layout может выдавать неверные результаты.",
  },
  en: {
    tagDate: "📅 Date", tagModel: "🧠 Model", tagSeed: "🎲 Seed", tagMeta: "🏷 Meta",
    model: "Model", clip: "CLIP", vae: "VAE", turboLora: "Turbo LoRA", loras: "LoRAs",
    mpx: "MPX", batch: "Batch", format: "Format", width: "Width", height: "Height", mult: "Mult",
    sampler: "Sampler", scheduler: "Scheduler", step: "Steps", cfg: "CFG", denoise: "Denoise",
    grain: "Film Grain", intensity: "Intensity", scale: "Scale", temp: "Temp", vignette: "Vignette",
    seedvr2: "SeedVR2", svrModel: "SeedVR2 Model", svrVae: "SeedVR2 VAE", tile: "Tile", colorFix: "Color Fix",
    slg: "SLG (Skip Layer)", doubleLayers: "Double Layers", singleLayers: "Single Layers", startPct: "Start %", endPct: "End %",
    flowShift: "Flow Shift", shift: "Shift", sampling: "Sampling",
    clearCache: "Clear cache", freeVram: "Free VRAM", freeRam: "Free RAM", resetPeak: "Reset peak",
    refTitle: "Reference", refDrop: "Drop image here or click 📁", refDesc: "✨ Describe",
    prompt: "Prompt", promptPh: "Enter your prompt...",
    sysPrompt: "System Prompt", stylesBtn: "Styles", styleClear: "No style",
    st_iphone: "iPhone", st_realism: "Realism", st_dramatic: "Dramatic",
    st_cyberpunk: "Cyberpunk", st_pixelart: "Pixel Art", st_oilpaint: "Oil Paint",
    st_pencil: "Pencil", st_cinematic: "Cinematic", st_anime: "Anime",
    st_noir: "Film Noir", st_watercolor: "Watercolor", st_render3d: "3D Render",
    st_cartoon: "Cartoon", st_steampunk: "Steampunk", st_retro: "Retro",
    st_pinup: "Pin-Up", st_popart: "Pop Art", st_fantasy: "Fantasy",
    st_bw: "B&W", st_lowkey: "Low-Key", st_highkey: "High-Key",
    st_macro: "Macro", st_fisheye: "Fisheye", st_comic: "Comic",
    st_tiltshift: "Tilt-Shift", st_doubleexp: "Double Exp.", st_polaroid: "Polaroid",
    st_studio: "Studio", st_clay: "Claymation", st_graffiti: "Graffiti",
    st_neon: "Neon", st_artdeco: "Art Deco", st_renaissance: "Renaissance",
    st_poster: "Soviet Poster", st_gothic: "Gothic", st_minimal: "Minimalism",
    st_ukiyoe: "Ukiyo-e", st_embroidery: "Embroidery", st_darkfantasy: "Dark Fantasy",
    st_vhs: "Horror / VHS", st_sticker: "Sticker", st_blueprint: "Blueprint",
    runGen: "▶ Generate Image", negPrompt: "Negative Prompt", negPh: "Negative prompt (optional)...",
    seed: "Seed", fix: "Fix", random: "Random", histSeed: "Seed History",
    totTime: "Total Time", genTime: "Frame Generation", livePrev: "Live Preview",
    saveImg: "Save Image", savePrev: "Output Image (Save Image)",
    fmt: "Format", mode: "Mode", prefix: "Prefix", upscale: "⚡ Upscale", noPhoto: "No image",
    genHist: "🕒 Generation History",
    cmpTitle: "Compare: Before / After", cmpBefore: "BEFORE (Raw)", cmpAfter: "AFTER (Grain / SeedVR2)",
    palette: "Color Palette", language: "Interface Language",
    errTitle: "Studio Error", warnTitle: "Warning", okTitle: "Success",
    errNoModel: "No main Model selected in the left column.",
    errNoClip: "No text encoder (CLIP) selected in the left column.",
    errNoVae: "No VAE (or Baked / Auto) selected in the left column.",
    errOom: "Out of Video Memory (VRAM). Lower MPX / Batch or click Free VRAM.",
    errCopied: "Error text copied",
    errNotMossModel: "Selected model is not a MOSS-Image architecture! This studio only supports MOSS models.",
    errNotMossClip: "Selected CLIP does not support MOSS-Image architecture! Please select a Qwen / MOSS text encoder.",
    errNotMossVae: "Selected VAE is incompatible with MOSS-Image architecture! Use flux2-vae or Baked / Auto.",
    errMismatchGguf: "Selected file extension does not match the GGUF / DIFFUSION (CLIP) toggle.",
    errTensorShape: "MOSS-Image architecture error: selected Model, CLIP, or VAE does not match MOSS specifications.",
    errNotSeedvr2: "Invalid model or VAE in SeedVR2 settings! Please select a seedvr2_... upscaler model and matching VAE.",
    tip_model: "Main MOSS-Image diffusion model. GGUF filters quantized models (.gguf) to save VRAM, while DIFFUSION shows standard (.safetensors) weights.",
    tip_clip: "Text encoder & built-in LLM (Qwen / MOSS). Encodes prompts and powers both '✨ LLM' enhancement and '✨ Describe' vision-to-prompt.",
    tip_vae: "Latent-to-pixel decoder. For MOSS-Image, select flux2-vae or Baked / Auto if your checkpoint includes a built-in VAE.",
    tip_dims: "MPX sets target pixel area (1.0 MPX ≈ 1024×1024). Mult snaps dimensions to multiples (16 or 32 recommended for MOSS/Flux2). Drag the box edges below to resize visually.",
    tip_sampler: "Sampler & Scheduler control the denoising trajectory. For MOSS Turbo, euler + simple with 6–8 steps and CFG 1.0 works best.",
    tip_grain: "Procedural Perlin film grain applied after decoding. Adds organic film texture, warm/cool color temperature shift, and edge vignette.",
    tip_seedvr2: "SeedVR2 neural upscaler. Enhances resolution and micro-details. Tile splits the image to save VRAM; Color Fix preserves original tones.",
    tip_slg: "Skip Layer Guidance skips selected DiT blocks during sampling to boost sharpness, fine textures, and local contrast.",
    tip_flow: "Flow Shift (ModelSamplingAuraFlow) shifts the noise schedule for Flow models. Values around 5.0–7.0 improve global composition.",
    tip_cache: "Automatically unloads models from VRAM and trims system RAM right after generation finishes.",
    tip_llm: "Built-in prompt assistant powered by your selected Qwen CLIP. '✨ LLM' expands short text ideas; '✨ Describe' analyzes the reference image.",
    tip_layout: "Visual spatial layout for MOSS-Image (object, character, text). Drag boxes on the mini-canvas, clear with 🗑, or click '⛶ Expand' for detailed layers. ⚠️ Experimental feature: may produce inaccurate results if it conflicts with your text prompt or 3D Camera.",
    tip_cam3d: "3D camera viewpoint controller: Left-drag to orbit (Yaw/Pitch), wheel for distance (Dist), middle/right-drag for horizon tilt (Roll), ↺ to reset, '⛶ Expand' for full 3D studio. ⚠️ Experimental feature: may produce inaccurate results if it conflicts with your text prompt or Layout.",
  },

  zh: {
    tagDate: "📅 日期", tagModel: "🧠 模型", tagSeed: "🎲 种子", tagMeta: "🏷 元数据",
    model: "模型 (Model)", clip: "文本编码 (CLIP)", vae: "VAE 解码器", turboLora: "加速 LoRA", loras: "LoRA 模型",
    mpx: "百万像素", batch: "批次", format: "比例", width: "宽度", height: "高度", mult: "步进倍数",
    sampler: "采样器", scheduler: "调度器", step: "步数", cfg: "引导 (CFG)", denoise: "降噪强度",
    grain: "胶片颗粒", intensity: "颗粒强度", scale: "颗粒大小", temp: "色温", vignette: "暗角",
    seedvr2: "SeedVR2 高清放大", svrModel: "放大模型", svrVae: "放大 VAE", tile: "分块大小", colorFix: "色彩校正",
    slg: "跳层引导 (SLG)", doubleLayers: "双层索引", singleLayers: "单层索引", startPct: "起始 %", endPct: "结束 %",
    flowShift: "流偏移 (Shift)", shift: "偏移值", sampling: "采样模式",
    clearCache: "清理缓存", freeVram: "释放显存", freeRam: "释放内存", resetPeak: "重置峰值",
    refTitle: "参考图", refDrop: "拖拽图片到此处或点击 📁", refDesc: "✨ 反推描述",
    prompt: "提示词 (Prompt)", promptPh: "请输入提示词...",
    sysPrompt: "系统提示词", stylesBtn: "风格", styleClear: "无风格",
    st_iphone: "手机直拍", st_realism: "写实摄影", st_dramatic: "戏剧光影",
    st_cyberpunk: "赛博朋克", st_pixelart: "像素艺术", st_oilpaint: "厚涂油画",
    st_pencil: "铅笔素描", st_cinematic: "电影质感", st_anime: "日系动漫",
    st_noir: "黑白胶片", st_watercolor: "水彩插画", st_render3d: "3D 渲染",
    st_cartoon: "卡通风格", st_steampunk: "蒸汽朋克", st_retro: "复古怀旧",
    st_pinup: "复古海报", st_popart: "波普艺术", st_fantasy: "史诗奇幻",
    st_bw: "黑白摄影", st_lowkey: "低调暗调", st_highkey: "高调明亮",
    st_macro: "微距摄影", st_fisheye: "鱼眼镜头", st_comic: "美式漫画",
    st_tiltshift: "移轴微缩", st_doubleexp: "双重曝光", st_polaroid: "拍立得",
    st_studio: "影棚人像", st_clay: "黏土定格", st_graffiti: "街头涂鸦",
    st_neon: "霓虹光影", st_artdeco: "装饰艺术", st_renaissance: "文艺复兴",
    st_poster: "复古海报", st_gothic: "哥特暗黑", st_minimal: "极简主义",
    st_ukiyoe: "浮世绘", st_embroidery: "立体刺绣", st_darkfantasy: "黑暗奇幻",
    st_vhs: "恐怖录像带", st_sticker: "贴纸风格", st_blueprint: "工程蓝图",
    runGen: "▶ 开始生成", negPrompt: "负向提示词", negPh: "负向提示词（可选）...",
    seed: "随机种子", fix: "固定", random: "随机", histSeed: "历史种子",
    totTime: "总耗时", genTime: "单帧生成耗时", livePrev: "实时预览窗口",
    saveImg: "保存图像", savePrev: "生成结果 (Save Image)",
    fmt: "格式", mode: "模式", prefix: "文件前缀", upscale: "⚡ 高清放大", noPhoto: "无图像",
    genHist: "🕒 生成历史",
    cmpTitle: "对比：原图 / 处理后", cmpBefore: "原图 (Raw)", cmpAfter: "处理后 (Grain / SeedVR2)",
    palette: "界面配色方案", language: "界面语言",
    errTitle: "工作室错误", warnTitle: "提示", okTitle: "完成",
    errNoModel: "请在左侧栏选择主模型 (Model)。",
    errNoClip: "请在左侧栏选择文本编码器 (CLIP)。",
    errNoVae: "请在左侧栏选择 VAE 解码器。",
    errOom: "显存 (VRAM) 不足。请降低像素 (MPX) 或点击释放显存。",
    errCopied: "错误信息已复制",
    errNotMossModel: "所选模型不属于 MOSS-Image 架构！本工作室仅支持 MOSS 模型。",
    errNotMossClip: "所选 CLIP 不支持 MOSS-Image 架构！请选择 Qwen / MOSS 文本编码器。",
    errNotMossVae: "所选 VAE 与 MOSS-Image 架构不兼容！请使用 flux2-vae 或 Baked / Auto。",
    errMismatchGguf: "所选文件后缀与 GGUF / DIFFUSION (CLIP) 开关模式不匹配。",
    errTensorShape: "MOSS-Image 架构错误：所选模型、CLIP 或 VAE 不符合 MOSS 规格。",
    errNotSeedvr2: "SeedVR2 设置中的模型或 VAE 不正确！请选择 seedvr2_... 放大模型及对应的 VAE。",
    tip_model: "MOSS-Image 主扩散模型。GGUF 筛选量化模型以节省显存，DIFFUSION 显示标准模型文件。",
    tip_clip: "文本编码器与内置大语言模型（Qwen / MOSS），用于编码提示词并驱动「✨ LLM」扩写和「✨ 反推描述」功能。",
    tip_vae: "潜在空间解码器。MOSS-Image 请选择 flux2-vae 或 Baked / Auto（内置 VAE）。",
    tip_dims: "MPX 控制总像素面积（1.0 MPX ≈ 1024×1024），步进倍数对齐宽高（推荐 16 或 32）。可直接拖动下方预览框边缘调整比例。",
    tip_sampler: "采样器与调度器决定去噪路径。MOSS 加速模式下推荐使用 euler + simple，步数 6–8，CFG 1.0。",
    tip_grain: "在图像解码后叠加程序化柏林胶片颗粒，支持调节颗粒强度、色温冷暖偏移和暗角效果。",
    tip_seedvr2: "SeedVR2 神经网络高清放大器。Tile 分块处理可降低显存占用，Color Fix 保持原始色彩一致。",
    tip_slg: "跳层引导 (SLG) 在采样期间跳过指定 DiT 层，有效增强画面锐度、纹理细节和局部对比度。",
    tip_flow: "Flow Shift 调整流匹配模型的噪声时间表，5.0–7.0 可改善构图与整体结构。",
    tip_cache: "生成完成后自动释放显存 (VRAM) 并清理系统内存 (RAM)。",
    tip_llm: "基于所选 Qwen CLIP 的内置提示词助手。「✨ LLM」将简短想法扩写为详细提示词，「✨ 反推描述」根据参考图生成描述。",
    tip_layout: "MOSS-Image 可视化空间布局 (object / character / text)。可在迷你画布上直接拖动框体、点击 🗑 清空，或点击「⛶ 展开」详细编辑。⚠️ 实验性功能：与文本提示词或 3D Camera 冲突时可能会生成不准确的结果。",
    tip_cam3d: "3D 相机视角取景器：左键拖动旋转 (Yaw/Pitch)，滚轮缩放距离 (Dist)，中键/右键倾斜地平线 (Roll)，↺ 重置，「⛶ 展开」打开完整控制台。⚠️ 实验性功能：与文本提示词或 Layout 布局冲突时可能会生成不准确的结果。",
  },
};

function tr(st, key) {
  const lang = st?.lang || "ru";
  return (AIO_I18N[lang] && AIO_I18N[lang][key]) || AIO_I18N.ru[key] || key;
}

const AIO_THEMES = {
  light:    { label: "Anodized Titanium", bg: "#6c7380", col: "#838b99", card: "#949ca9", inp: "#767e8c", txt: "#111318", sub: "#252932", acc: "#4e5968", brd: "rgba(12,15,20,0.32)", light: true },
  obsidian: { label: "Obsidian Pro",      bg: "#070709", col: "#0d0d11", card: "#09090c", inp: "#14141a", txt: "#ececef", sub: "#868692", acc: "#f66744", brd: "rgba(255,255,255,0.07)" },
  forest:   { label: "Black Forest",      bg: "#040d0b", col: "#081713", card: "#05110e", inp: "#0c221c", txt: "#eef2e6", sub: "#7e968c", acc: "#e87a24", brd: "rgba(180,220,200,0.09)" },
  cherry:   { label: "Black Cherry",      bg: "#0d0509", col: "#160910", card: "#10060b", inp: "#220e18", txt: "#f5eaee", sub: "#9e7c89", acc: "#d63362", brd: "rgba(240,190,210,0.09)" },
  choco:    { label: "Chocolate Melange", bg: "#0c0705", col: "#150d09", card: "#0f0906", inp: "#21140e", txt: "#f3ece6", sub: "#9c8578", acc: "#e6953a", brd: "rgba(235,205,185,0.09)" },
  charcoal: { label: "Blue Charcoal",     bg: "#040a0c", col: "#081215", card: "#050d10", inp: "#0c1b20", txt: "#e8f4f6", sub: "#76959c", acc: "#38d9e8", brd: "rgba(180,230,240,0.09)" },
  ocean:    { label: "Dark Ocean",        bg: "#040a12", col: "#081320", card: "#050e18", inp: "#0d1d30", txt: "#e8f1f8", sub: "#7892ab", acc: "#eb8c5e", brd: "rgba(180,215,245,0.10)" },
};
function applyNodeTheme(root, st) {
  if (!root) return;
  const t = AIO_THEMES[st.themeStyle] || AIO_THEMES.obsidian;
  const acc = st.accentColor || t.acc;
  const hex = acc.replace("#", "");
  const r = parseInt(hex.substring(0, 2), 16) || 246;
  const g = parseInt(hex.substring(2, 4), 16) || 103;
  const b = parseInt(hex.substring(4, 6), 16) || 68;

  root.style.setProperty("--aio-acc", acc);
  root.style.setProperty("--aio-acc-rgb", `${r},${g},${b}`);
  root.style.setProperty("--aio-bg", t.bg);
  root.style.setProperty("--aio-col", t.col);
  root.style.setProperty("--aio-card", t.card);
  root.style.setProperty("--aio-inp", t.inp);
  root.style.setProperty("--aio-txt", t.txt);
  root.style.setProperty("--aio-sub", t.sub);
  root.style.setProperty("--aio-brd", t.brd);
   root.classList.toggle("aio-light", !!t.light);
}

function injectCSS() {
  if (document.getElementById("aio-studio-css")) return;
  const s = document.createElement("style");
  s.id = "aio-studio-css";
  s.textContent = [
    ".aio-root{--aio-acc:#f66744;--aio-acc-rgb:246,103,68;--aio-bg:#09090b;--aio-col:#111115;--aio-card:#0c0c10;--aio-inp:#18181f;--aio-txt:#e4e4e7;--aio-sub:#8e8e98;--aio-brd:rgba(255,255,255,0.08);width:100%;min-width:1160px;zoom:0.67;position:relative;height:366px;min-height:366px;box-sizing:border-box;background:var(--aio-bg);border:1px solid var(--aio-brd);border-radius:12px;padding:10px;margin-top:-407px;display:flex;flex-direction:row;gap:8px;font-family:'Segoe UI',system-ui,sans-serif;color:var(--aio-txt);user-select:none;overflow:visible;box-shadow:0 20px 50px rgba(0,0,0,.65);}",
    ".aio-root.aio-light{background:linear-gradient(145deg,#78808e 0%,#5e6573 100%);border:1px solid rgba(255,255,255,0.22);border-bottom-color:rgba(10,12,18,0.65);box-shadow:0 28px 64px rgba(5,7,12,.62),inset 0 1px 0 rgba(255,255,255,.34);}",
    ".aio-root.aio-light .aio-header{background:linear-gradient(180deg,#343944 0%,#22262e 100%);border:1px solid rgba(10,12,18,0.6);border-top-color:rgba(255,255,255,0.22);box-shadow:0 6px 16px rgba(5,7,12,.38),inset 0 1px 0 rgba(255,255,255,.15);}",
    ".aio-root.aio-light .aio-header .aio-btn{background:linear-gradient(180deg,#464c59 0%,#30353f 100%);color:#eef2f7;border-color:rgba(255,255,255,0.18);box-shadow:0 2px 5px rgba(0,0,0,.42),inset 0 1px 0 rgba(255,255,255,.16);}",
    ".aio-root.aio-light .aio-header .aio-btn:hover{background:linear-gradient(180deg,#586070 0%,#3e4452 100%);border-color:rgba(220,228,242,.6);color:#fff;}",
    ".aio-root.aio-light .aio-col{background:linear-gradient(180deg,#9aa2b0 0%,#838b99 100%);border:1px solid rgba(12,15,22,0.34);border-top-color:rgba(255,255,255,0.48);border-bottom-color:rgba(12,15,22,0.46);box-shadow:0 8px 20px rgba(5,7,12,.3),0 2px 4px rgba(5,7,12,.18),inset 0 1px 0 rgba(255,255,255,.4);}",
    ".aio-root.aio-light .aio-box,.aio-root.aio-light .aio-sec,.aio-root.aio-light .aio-mon,.aio-root.aio-light .aio-timer-box{background:linear-gradient(180deg,#aab2bf 0%,#939ba8 100%);border:1px solid rgba(12,15,22,0.28);border-top-color:rgba(255,255,255,0.52);border-bottom-color:rgba(12,15,22,0.38);box-shadow:0 4px 12px rgba(5,7,12,.22),inset 0 1px 0 rgba(255,255,255,.44);}",
    ".aio-root.aio-light .aio-lbl,.aio-root.aio-light .aio-mtitle{color:#171a21;text-shadow:0 1px 0 rgba(255,255,255,.36);font-weight:700;}",
    ".aio-root.aio-light .aio-sel,.aio-root.aio-light .aio-inp,.aio-root.aio-light .aio-txt{background:linear-gradient(180deg,#49505d 0%,#545c6b 100%);border:1px solid rgba(10,12,18,0.52);border-top-color:rgba(10,12,18,0.65);border-bottom-color:rgba(255,255,255,0.34);color:#eef2f7;font-weight:500;box-shadow:inset 0 2px 6px rgba(5,7,12,.42),0 1px 0 rgba(255,255,255,.3);}",
    ".aio-root.aio-light .aio-sel:focus,.aio-root.aio-light .aio-inp:focus,.aio-root.aio-light .aio-txt:focus{background:#434a57;border-color:rgba(215,224,238,.75);}",
    ".aio-root.aio-light .aio-txt::placeholder{color:rgba(238,242,247,.52);}",
    ".aio-root.aio-light .aio-btn,.aio-root.aio-light .aio-hist-btn,.aio-root.aio-light .aio-mbtn,.aio-root.aio-light .aio-acc-head{background:linear-gradient(180deg,#3d434f 0%,#292e37 100%);color:#eef2f7;border:1px solid rgba(10,12,18,0.55);border-top-color:rgba(255,255,255,0.22);border-bottom-color:rgba(10,12,18,0.65);box-shadow:0 3px 7px rgba(5,7,12,.3),inset 0 1px 0 rgba(255,255,255,.15);font-weight:600;text-shadow:0 1px 1px rgba(0,0,0,.5);}",
    ".aio-root.aio-light .aio-btn:hover,.aio-root.aio-light .aio-hist-btn:hover,.aio-root.aio-light .aio-mbtn:hover,.aio-root.aio-light .aio-acc-head:hover{background:linear-gradient(180deg,#4d5463 0%,#363c47 100%);border-color:rgba(215,224,238,.65);color:#fff;}",
    ".aio-root.aio-light .aio-btn.primary{background:linear-gradient(180deg,#c5cdd9 0%,#9ca5b4 100%);border:1px solid rgba(255,255,255,0.58);border-bottom-color:rgba(10,12,18,0.48);color:#12151b;font-weight:800;text-shadow:0 1px 0 rgba(255,255,255,.55);box-shadow:0 0 12px rgba(205,214,228,.32),0 4px 12px rgba(5,7,12,.32),inset 0 1px 0 rgba(255,255,255,.72);}",
    ".aio-root.aio-light .aio-btn.primary:hover{background:linear-gradient(180deg,#d2d9e4 0%,#aab3c2 100%);box-shadow:0 0 16px rgba(220,228,240,.45),0 5px 14px rgba(5,7,12,.35);}",
    ".aio-root.aio-light .aio-acc-body,.aio-root.aio-light .aio-info-pop{background:linear-gradient(180deg,#9aa2b0 0%,#828a98 100%);border:1px solid rgba(10,12,18,0.45);box-shadow:0 18px 42px rgba(5,7,12,.52);z-index:320;}",
    ".aio-root.aio-light .aio-tog{background:#3a404c;border:1px solid rgba(10,12,18,0.55);box-shadow:inset 0 1px 4px rgba(5,7,12,.5);}",
    ".aio-root.aio-light .aio-tog.on{background:rgba(195,205,222,.28);border-color:rgba(218,226,240,.65);box-shadow:0 0 7px rgba(200,210,226,.28),inset 0 1px 2px rgba(255,255,255,.2);}",
    ".aio-root.aio-light .aio-tog.on::after{background:#dce3ee;box-shadow:0 0 6px rgba(220,227,238,.6);}",
    ".aio-root.aio-light .aio-prev,.aio-root.aio-light .aio-cmp,.aio-root.aio-light .aio-hist,.aio-root.aio-light .aio-prog-trk,.aio-root.aio-light .aio-mbar{background:#474e5b;border:1px solid rgba(10,12,18,0.45);border-top-color:rgba(10,12,18,0.58);border-bottom-color:rgba(255,255,255,0.3);color:#cfd6e2;box-shadow:inset 0 2px 8px rgba(5,7,12,.45),0 1px 0 rgba(255,255,255,.25);}",
    ".aio-root.aio-light .aio-mbar i{background:linear-gradient(90deg,#9aa5b6 0%,#dce3ee 100%)!important;}",
    ".aio-root.aio-light .aio-mval,.aio-root.aio-light .aio-mstrip b,.aio-root.aio-light .aio-dim-bar,.aio-root.aio-light .aio-dim-split > div{color:#15181f;font-weight:700;}",
    ".aio-root.aio-light .aio-hist-item{color:#eef2f7;}",
    ".aio-root.aio-light .aio-hist-item:not(.empty):hover{background:rgba(255,255,255,.12);color:#fff;}",
    ".aio-root.aio-light .aio-info-btn{background:linear-gradient(180deg,#49505e 0%,#323742 100%);color:#eef2f7;border-color:rgba(10,12,18,0.48);box-shadow:0 1px 3px rgba(5,7,12,.32);}",
    ".aio-main{flex:1;min-width:0;display:flex;flex-direction:column;gap:8px;height:100%;}",
    ".aio-header{height:58px;flex:none;display:flex;align-items:center;justify-content:space-between;padding:0 14px;background:linear-gradient(180deg,rgba(255,255,255,.055) 0%,rgba(255,255,255,.01) 45%,rgba(0,0,0,.22) 100%),var(--aio-col);border:1px solid var(--aio-brd);border-top-color:rgba(255,255,255,.16);border-radius:10px;box-shadow:0 6px 14px rgba(0,0,0,.48),inset 0 1px 0 rgba(255,255,255,.09);}",
    ".aio-logo-slot{display:flex;align-items:center;gap:12px;height:100%;}",
    ".aio-logo-box{height:52px;width:52px;padding:0;border-radius:8px;background:transparent;border:none;display:flex;align-items:center;justify-content:center;overflow:hidden;flex:none;}",
    ".aio-logo-box img{height:100%;width:100%;object-fit:contain;display:block;mix-blend-mode:lighten;transform:scale(1.38);}",
    ".aio-brand-title{font-family:'Bahnschrift','Segoe UI',system-ui,sans-serif;font-size:20px;font-weight:800;letter-spacing:.05em;display:flex;align-items:center;gap:10px;}",
    ".aio-brand-title > span:first-child{background:linear-gradient(180deg,#ffd47e 0%,#f7a13e 55%,#e86f24 100%);-webkit-background-clip:text;-webkit-text-fill-color:transparent;filter:drop-shadow(0 0 8px rgba(247,161,62,.35)) drop-shadow(0 1px 2px rgba(0,0,0,.85));}",
    ".aio-brand-badge{font-size:9.5px;padding:2px 8px;border-radius:10px;background:rgba(247,161,62,.14);border:1px solid rgba(247,161,62,.55);color:#ffc973;text-shadow:0 1px 2px rgba(0,0,0,.8);font-weight:700;letter-spacing:.08em;text-transform:none;}",
    ".aio-top{display:grid;grid-template-columns:minmax(0,0.72fr) minmax(0,0.72fr) minmax(0,0.76fr) minmax(0,2.2fr);gap:8px;flex:1;min-height:0;width:100%;}",
    ".aio-col{display:flex;flex-direction:column;gap:7px;background:linear-gradient(180deg,rgba(255,255,255,.045) 0%,rgba(255,255,255,.01) 35%,rgba(0,0,0,.18) 100%),var(--aio-col);border:1px solid var(--aio-brd);border-top-color:rgba(255,255,255,.15);border-radius:10px;padding:8px;min-height:0;min-width:0;box-shadow:0 8px 18px rgba(0,0,0,.55),0 2px 4px rgba(0,0,0,.4),inset 0 1px 0 rgba(255,255,255,.09),inset 0 -1px 0 rgba(0,0,0,.35);}",
".aio-grp{display:flex;flex-direction:column;gap:3px;flex:none;}",
    ".aio-box,.aio-sec,.aio-mon,.aio-timer-box{background:linear-gradient(180deg,rgba(255,255,255,.03) 0%,rgba(0,0,0,.16) 100%),var(--aio-card);border:1px solid var(--aio-brd);border-top-color:rgba(255,255,255,.12);border-radius:8px;padding:7px;display:flex;flex-direction:column;gap:6px;position:relative;overflow:hidden;flex:none;box-shadow:0 4px 10px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.06);}",
    ".aio-lbl{font-size:10px;text-transform:uppercase;letter-spacing:.06em;color:var(--aio-sub);font-weight:600;display:flex;align-items:center;justify-content:space-between;gap:4px;text-shadow:0 1px 1px rgba(0,0,0,.6);}",
    ".aio-sel,.aio-inp,.aio-txt{width:100%;box-sizing:border-box;background:var(--aio-inp);border:1px solid var(--aio-brd);border-bottom-color:rgba(255,255,255,.1);border-radius:6px;color:var(--aio-txt);font-size:11.5px;padding:4px 7px;outline:none;font-family:inherit;box-shadow:inset 0 2px 4px rgba(0,0,0,.48),0 1px 0 rgba(255,255,255,.04);transition:border-color .15s,box-shadow .15s;}",
    ".aio-sel:focus,.aio-inp:focus,.aio-txt:focus{border-color:var(--aio-acc);box-shadow:inset 0 2px 4px rgba(0,0,0,.48),0 0 0 2px rgba(var(--aio-acc-rgb),.22);}",
    ".aio-sel option{font-size:16px;padding:6px 10px;background:var(--aio-bg);color:var(--aio-txt);}",
    ".aio-txt{resize:none;flex:1;min-height:54px;line-height:1.38;}",
    ".aio-row{display:flex;align-items:center;gap:6px;}",
    ".aio-chk{display:inline-flex;align-items:center;gap:4px;font-size:10.5px;color:var(--aio-sub);cursor:pointer;white-space:nowrap;}",
    ".aio-chk input{accent-color:var(--aio-acc);cursor:pointer;margin:0;}",
    ".aio-lora-row{display:grid;grid-template-columns:minmax(0,1fr) 44px 28px;gap:4px;align-items:center;}",
    ".aio-lora-row.has-del{grid-template-columns:18px minmax(0,1fr) 42px 28px;gap:3px;}",
    ".aio-lora-del{background:transparent;border:1px solid transparent;color:var(--aio-sub);border-radius:4px;padding:0;height:20px;width:18px;font-size:10px;cursor:pointer;display:flex;align-items:center;justify-content:center;transition:.14s;}",
    ".aio-lora-del:hover{background:rgba(239,68,68,.18);border-color:rgba(239,68,68,.55);color:#fca5a5;}",
    ".aio-tog{width:28px;height:16px;border-radius:9px;background:#262630;border:1px solid var(--aio-brd);position:relative;cursor:pointer;transition:.18s;}",
    ".aio-tog::after{content:'';position:absolute;top:1px;left:1px;width:12px;height:12px;border-radius:50%;background:#888;transition:.18s;}",
    ".aio-tog.on{background:rgba(var(--aio-acc-rgb),.24);border-color:var(--aio-acc);}",
    ".aio-tog.on::after{left:13px;background:var(--aio-acc);box-shadow:0 0 6px rgba(var(--aio-acc-rgb),.65);}",
    ".aio-grid3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:5px;}",
    ".aio-grid2{display:grid;grid-template-columns:1fr 1fr;gap:5px;}",
    ".aio-aspect-box{height:315px;flex:none;background:var(--aio-card);border:1px solid var(--aio-brd);border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:11px;color:#71717a;position:relative;}",
    ".aio-sl-row{display:grid;grid-template-columns:52px 1fr 48px;gap:6px;align-items:center;font-size:11px;color:var(--aio-txt);}",
    ".aio-sl-row input[type=range]{width:100%;accent-color:var(--aio-acc);margin:0;cursor:pointer;}",
    ".aio-sl-row input[type=number]{text-align:center;padding:4px 2px;-moz-appearance:textfield;}",
    ".aio-inp::-webkit-outer-spin-button,.aio-inp::-webkit-inner-spin-button{-webkit-appearance:none;margin:0;}",
    ".aio-acc-wrap{position:relative;}",
    ".aio-acc-head{display:flex;align-items:center;justify-content:space-between;background:linear-gradient(180deg,rgba(255,255,255,.045) 0%,rgba(0,0,0,.15) 100%),var(--aio-inp);border:1px solid var(--aio-brd);border-top-color:rgba(255,255,255,.14);border-bottom-color:rgba(var(--aio-acc-rgb),.32);border-radius:6px;padding:4px 7px;font-size:11px;cursor:pointer;box-shadow:0 3px 9px rgba(var(--aio-acc-rgb),.22),0 3px 6px rgba(0,0,0,.4),inset 0 1px 0 rgba(255,255,255,.07);transition:border-color .15s,box-shadow .15s,transform .1s;}",
    ".aio-acc-head:hover{border-color:rgba(var(--aio-acc-rgb),.55);}",
    ".aio-acc-body{display:none;position:absolute;left:0;right:0;top:calc(100% + 4px);z-index:100;padding:8px;background:var(--aio-col);border:1px solid var(--aio-brd);border-radius:8px;font-size:10.5px;color:var(--aio-sub);flex-direction:column;gap:6px;box-shadow:0 14px 32px rgba(0,0,0,.92);}",
    ".aio-acc-body.open{display:flex;}",
    ".aio-dsel{position:relative;width:100%;min-width:0;}",
    ".aio-dsel-btn{width:100%;box-sizing:border-box;background:var(--aio-inp);border:1px solid var(--aio-brd);border-radius:6px;color:var(--aio-txt);font-size:11.5px;padding:4px 20px 4px 6px;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;position:relative;}",
    ".aio-dsel-btn:hover,.aio-dsel.open .aio-dsel-btn{border-color:var(--aio-acc);}",
    ".aio-dsel-btn::after{content:'▾';position:absolute;right:6px;top:50%;transform:translateY(-50%);color:var(--aio-sub);font-size:10px;pointer-events:none;}",
    ".aio-dsel-menu{display:none;position:absolute;left:0;top:calc(100% + 2px);min-width:290px;max-width:440px;background:var(--aio-bg);border:1px solid var(--aio-brd);border-radius:6px;z-index:150;box-shadow:0 14px 32px rgba(0,0,0,.95);padding:4px;flex-direction:column;gap:4px;}",
    ".aio-dsel.open .aio-dsel-menu{display:flex;}",
    ".aio-dsel-search{width:100%;box-sizing:border-box;background:var(--aio-card);border:1px solid var(--aio-brd);border-radius:4px;color:var(--aio-txt);font-size:11.5px;padding:4px 6px;outline:none;font-family:inherit;}",
    ".aio-dsel-search:focus{border-color:var(--aio-acc);}",
    ".aio-dsel-list{max-height:260px;overflow-y:auto;display:flex;flex-direction:column;}",
    ".aio-dsel-opt{flex:none;padding:4px 6px;font-size:11px;color:var(--aio-txt);cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.35;border-radius:4px;}",
    ".aio-dsel-opt:hover,.aio-dsel-opt.sel{background:rgba(var(--aio-acc-rgb),.22);color:#fff;}",
    ".aio-mon{flex:none;background:var(--aio-card);border:1px solid var(--aio-brd);border-radius:7px;padding:5px 8px;display:flex;flex-direction:column;gap:3px;font-family:ui-monospace,Consolas,monospace;font-size:11px;--smp-acc:var(--aio-acc);}",
    ".aio-mtitle{display:flex;align-items:center;gap:6px;font-size:10px;letter-spacing:.06em;color:var(--aio-sub);text-transform:uppercase;}",
    ".aio-mdot{width:6px;height:6px;border-radius:50%;background:#3ec371;flex:none;}",
    ".aio-mtitle.is-run .aio-mdot{background:var(--aio-acc);}",
    ".aio-mrow{display:flex;align-items:center;gap:7px;height:14px;}",
    ".aio-mbar{height:7px;background:rgba(255,255,255,.06);border-radius:4px;overflow:hidden;flex:1;position:relative;}",
    ".aio-mbar i{display:block;height:100%;background:var(--aio-acc);width:0%;transition:width .18s linear;}",
    ".aio-mpk{position:absolute;top:0;bottom:0;width:2px;background:#ffd9cd;display:none;}",
    ".aio-mval{width:84px;text-align:right;color:var(--aio-txt);font-size:10px;white-space:nowrap;}",
    ".aio-mstrip{display:flex;gap:10px;align-items:center;color:var(--aio-sub);font-size:10px;padding-top:1px;}",
    ".aio-mstrip b{color:var(--aio-txt);font-weight:400;}",
    ".aio-mstrip b.hot{color:#e8a33d;}",
    ".aio-macts{display:flex;gap:4px;margin-top:2px;}",
    ".aio-mbtn{flex:1;background:rgba(255,255,255,.045);border:1px solid var(--aio-brd);border-bottom-color:rgba(var(--aio-acc-rgb),.3);color:var(--aio-txt);border-radius:5px;padding:3px 4px;font-size:10px;cursor:pointer;text-align:center;font-family:inherit;transition:.15s;white-space:nowrap;box-shadow:0 3px 8px rgba(var(--aio-acc-rgb),.2),0 2px 5px rgba(0,0,0,.4);}",
    ".aio-mbtn:hover{background:var(--aio-acc);border-color:var(--aio-acc);color:#fff;}",
    ".aio-mbtn.ok{background:#3ec371!important;border-color:#3ec371!important;color:#fff!important;}",
    ".aio-hist-wrap{position:relative;height:58px;flex:none;z-index:20;}",
    ".aio-hist-wrap.expanded{z-index:105;}",
    ".aio-hist{position:absolute;top:0;left:0;right:0;background:var(--aio-card);border:1px solid var(--aio-brd);border-radius:6px;padding:3px 4px;display:flex;flex-direction:column;gap:2px;font-family:ui-monospace,Consolas,monospace;font-size:10.5px;box-sizing:border-box;}",
    ".aio-hist-wrap.expanded .aio-hist{background:var(--aio-col);border-color:var(--aio-brd);box-shadow:0 12px 28px rgba(0,0,0,.92);}",
    ".aio-hist-item{display:flex;justify-content:space-between;align-items:center;height:16px;padding:0 4px;border-radius:3px;color:var(--aio-txt);flex:none;}",
    ".aio-hist-item.empty{color:var(--aio-sub);opacity:.5;font-style:italic;}",
    ".aio-hist-item:not(.empty):hover{background:rgba(255,255,255,.06);color:#fff;}",
    ".aio-hist-more{position:absolute;bottom:-7px;left:50%;transform:translateX(-50%);background:var(--aio-inp);border:1px solid var(--aio-brd);color:var(--aio-sub);font-size:8.5px;line-height:1;padding:1px 7px;border-radius:8px;cursor:pointer;z-index:3;}",
    ".aio-hist-more:hover{border-color:var(--aio-acc);color:var(--aio-acc);}",
    ".aio-hist-wrap.expanded .aio-hist-more{position:sticky;bottom:0;left:auto;transform:none;align-self:center;margin-top:2px;box-shadow:0 2px 8px rgba(0,0,0,.6);}",
    ".aio-root.aio-light .aio-hist-more{background:linear-gradient(180deg,#444a56 0%,#2d323b 100%);color:#eef2f7;border-color:rgba(10,12,18,0.55);}",
    ".aio-loras-wrap{position:relative;height:96px;flex:none;z-index:22;}",
    ".aio-loras-wrap.expanded{z-index:115;}",
    ".aio-loras-box{position:absolute;top:0;left:0;right:0;background:var(--aio-card);border:1px solid var(--aio-brd);border-radius:7px;padding:4px 5px;display:flex;flex-direction:column;gap:5px;box-sizing:border-box;}",
    ".aio-loras-wrap.expanded .aio-loras-box{background:var(--aio-col);border-color:var(--aio-acc);box-shadow:0 14px 32px rgba(0,0,0,.92);max-height:270px;overflow-y:auto;padding-bottom:6px;}",
    ".aio-loras-wrap.expanded .aio-hist-more{position:sticky;bottom:0;left:auto;transform:none;align-self:center;margin-top:2px;box-shadow:0 2px 8px rgba(0,0,0,.6);}",
    ".aio-root.aio-light .aio-loras-box{background:#6e7684;border-color:rgba(12,15,20,0.34);box-shadow:inset 0 2px 6px rgba(6,8,12,.28),0 1px 0 rgba(255,255,255,.26);}",
    ".aio-root.aio-light .aio-loras-wrap.expanded .aio-loras-box{background:linear-gradient(180deg,#9aa2b0 0%,#828a98 100%);border-color:rgba(218,226,240,.65);box-shadow:0 18px 40px rgba(5,7,12,.52);}",
    ".aio-hist-btn{background:rgba(var(--aio-acc-rgb),.14);border:1px solid rgba(var(--aio-acc-rgb),.28);color:var(--aio-acc);border-radius:4px;padding:1px 6px;cursor:pointer;font-size:10px;transition:.15s;box-shadow:0 2px 7px rgba(var(--aio-acc-rgb),.24);}",
    ".aio-hist-btn:hover{background:var(--aio-acc);color:#fff;}",
    ".aio-timer-box{background:var(--aio-card);border:1px solid var(--aio-brd);border-radius:7px;padding:5px 7px;display:flex;flex-direction:column;gap:5px;}",
    ".aio-trow{display:flex;align-items:center;justify-content:space-between;font-family:ui-monospace,Consolas,monospace;font-size:12px;font-weight:700;letter-spacing:.04em;}",
    ".aio-tlbl{font-size:9px;text-transform:uppercase;letter-spacing:.06em;color:var(--aio-sub);font-weight:600;}",
    ".aio-prog-trk{height:7px;background:var(--aio-inp);border-radius:4px;position:relative;overflow:visible;}",
    ".aio-prog-fill{height:100%;width:0%;background:var(--aio-acc);border-radius:4px;transition:width .1s linear;}",
    ".aio-prog-fill.gen{background:#3ec371;}",
    ".aio-prog-trk::after{content:'';position:absolute;right:0;top:-2px;bottom:-2px;width:4px;background:repeating-linear-gradient(0deg,#fff 0 2px,#111 2px 4px);border-radius:1px;opacity:.65;}",
    ".aio-runner{position:absolute;top:-10px;left:0%;width:24px;height:16px;pointer-events:none;transition:left .1s linear;z-index:2;}",
    ".aio-prev{position:relative;flex:1;min-height:80px;background:var(--aio-card);border:1px solid var(--aio-brd);border-bottom-color:rgba(255,255,255,.1);border-radius:8px;display:flex;align-items:center;justify-content:center;color:var(--aio-sub);font-size:11px;overflow:hidden;box-shadow:inset 0 3px 8px rgba(0,0,0,.6),0 1px 0 rgba(255,255,255,.05);transition:border-color .15s;}",
    ".aio-dim-bar{background:transparent;color:var(--aio-sub);font-family:'Segoe UI',system-ui,sans-serif;font-size:11px;font-weight:500;text-align:center;padding:3px 4px 0;letter-spacing:.03em;flex:none;line-height:1.2;}",
    ".aio-dim-split{display:grid;grid-template-columns:1fr 1fr;background:transparent;flex:none;}",
    ".aio-dim-split > div{background:transparent;color:var(--aio-sub);font-family:'Segoe UI',system-ui,sans-serif;font-size:11px;font-weight:500;text-align:center;padding:3px 4px 0;letter-spacing:.03em;line-height:1.2;}",
    ".aio-btn{background:linear-gradient(180deg,rgba(255,255,255,.06) 0%,rgba(0,0,0,.18) 100%),var(--aio-inp);border:1px solid var(--aio-brd);border-top-color:rgba(255,255,255,.16);border-bottom-color:rgba(var(--aio-acc-rgb),.32);color:var(--aio-txt);border-radius:6px;padding:5px 8px;font-size:11px;cursor:pointer;text-align:center;box-shadow:0 3px 9px rgba(var(--aio-acc-rgb),.22),0 3px 7px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.08);transition:.15s;}",
    ".aio-btn:active{transform:translateY(1px);box-shadow:0 1px 2px rgba(0,0,0,.5),inset 0 1px 2px rgba(0,0,0,.4);}",
    ".aio-btn:hover{background:var(--aio-acc);border-color:var(--aio-acc);color:#fff;box-shadow:0 4px 13px rgba(var(--aio-acc-rgb),.45);}",
    ".aio-btn.primary{background:linear-gradient(180deg,color-mix(in srgb,var(--aio-acc) 82%,#fff) 0%,var(--aio-acc) 55%,color-mix(in srgb,var(--aio-acc) 78%,#000) 100%);border:1px solid rgba(255,255,255,0.42);border-bottom-color:rgba(0,0,0,0.55);color:#fff;font-weight:700;text-shadow:0 1px 2px rgba(0,0,0,.45);box-shadow:0 0 12px rgba(var(--aio-acc-rgb),.34),0 4px 11px rgba(0,0,0,.48),inset 0 1px 0 rgba(255,255,255,.55);}",
    ".aio-btn.primary:hover{filter:brightness(1.07);box-shadow:0 0 16px rgba(var(--aio-acc-rgb),.48),0 5px 13px rgba(0,0,0,.52),inset 0 1px 0 rgba(255,255,255,.68);}",
    ".aio-swatch{width:15px;height:15px;border-radius:50%;border:2px solid transparent;cursor:pointer;transition:transform .12s,border-color .12s;flex:none;}",
    ".aio-swatch:hover{transform:scale(1.15);}",
    ".aio-swatch.active{border-color:#fff;transform:scale(1.12);}",
    "@keyframes aio-spin{0%{transform:rotate(0deg);}45%{transform:rotate(180deg);}55%{transform:rotate(180deg);}100%{transform:rotate(360deg);}}",
    ".aio-spin{display:inline-block;animation:aio-spin 1.4s ease-in-out infinite;}",
    ".aio-cmp{position:relative;flex:1;background:var(--aio-card);border:1px solid var(--aio-brd);border-radius:7px;overflow:hidden;cursor:ew-resize;}",
    ".aio-cmp-before,.aio-cmp-after{position:absolute;inset:0;padding:8px 10px;display:flex;align-items:flex-start;font-size:11px;font-weight:700;letter-spacing:.05em;}",
    ".aio-cmp-before{background:linear-gradient(135deg,var(--aio-card),var(--aio-inp));color:var(--aio-sub);justify-content:flex-start;}",
    ".aio-cmp-after{background:linear-gradient(135deg,var(--aio-col),var(--aio-inp));color:var(--aio-acc);justify-content:flex-end;clip-path:inset(0 0 0 50%);}",
    ".aio-cmp-line{position:absolute;top:0;bottom:0;left:50%;width:2px;background:var(--aio-acc);pointer-events:none;}",
    ".aio-cmp-knob{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:18px;height:18px;border-radius:50%;background:var(--aio-acc);color:#fff;font-size:10px;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 6px rgba(0,0,0,.6);}",
    ".aio-toast-wrap{position:absolute;top:66px;left:50%;transform:translateX(-50%);z-index:220;display:flex;flex-direction:column;gap:6px;width:460px;max-width:92%;pointer-events:none;}",
    ".aio-toast{pointer-events:auto;display:flex;align-items:flex-start;justify-content:space-between;gap:10px;padding:9px 12px;border-radius:9px;background:var(--aio-col);border:1px solid #ef4444;border-left:4px solid #ef4444;color:var(--aio-txt);font-size:11.5px;line-height:1.4;box-shadow:0 14px 34px rgba(0,0,0,.92);animation:aio-fadein .18s ease-out;}",
    ".aio-toast.warn{border-color:#f59e0b;border-left-color:#f59e0b;}",
    ".aio-toast.ok{border-color:#3ec371;border-left-color:#3ec371;}",
    ".aio-toast-title{font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:.05em;margin-bottom:2px;color:#fca5a5;}",
    ".aio-toast.warn .aio-toast-title{color:#fcd34d;}",
    ".aio-toast.ok .aio-toast-title{color:#6ee7b7;}",
    ".aio-toast-msg{word-break:break-word;user-select:text;color:var(--aio-txt);}",
    ".aio-toast-acts{display:flex;gap:4px;flex:none;}",
    ".aio-info-btn{display:inline-flex;align-items:center;justify-content:center;width:14px;height:14px;border-radius:50%;background:rgba(255,255,255,.07);border:1px solid var(--aio-brd);color:var(--aio-sub);font-size:10px;font-weight:700;line-height:1;cursor:pointer;flex:none;transition:.15s;text-transform:none;letter-spacing:0;}",
    ".aio-info-btn:hover,.aio-info-btn.active{background:var(--aio-acc);border-color:var(--aio-acc);color:#fff;box-shadow:0 0 8px rgba(var(--aio-acc-rgb),.5);}",
    ".aio-info-pop{position:absolute;z-index:9999;width:265px;padding:10px 12px;border-radius:8px;background:var(--aio-col);border:1px solid var(--aio-acc);color:var(--aio-txt);font-family:'Segoe UI',system-ui,sans-serif;font-size:11.5px;line-height:1.45;text-transform:none;letter-spacing:normal;font-weight:400;box-shadow:0 16px 36px rgba(0,0,0,.96);pointer-events:auto;animation:aio-fadein .14s ease-out;}",
    "@keyframes aio-fadein{from{opacity:0;transform:translateY(-6px);}to{opacity:1;transform:translateY(0);}}",
    ".aio-le-bg{position:fixed;inset:0;z-index:99999;background:rgba(8,10,14,.86);display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box;}",
    ".aio-le-modal{width:min(1420px,96vw);height:min(880px,94vh);background:#14171f;border:1px solid #333948;border-radius:10px;display:flex;flex-direction:column;overflow:hidden;color:#e4e4e7;font-family:'Segoe UI',system-ui,sans-serif;box-shadow:0 24px 64px rgba(0,0,0,.75);}",
    ".aio-le-hdr{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 14px;background:#1b1f2a;border-bottom:1px solid #2d3343;flex-wrap:wrap;}",
    ".aio-le-body{display:flex;flex:1 1 auto;min-height:0;}",
    ".aio-le-stage{flex:1 1 auto;background:#0b0d12;display:flex;flex-direction:column;position:relative;overflow:hidden;}",
    ".aio-le-stage canvas{width:100%;height:100%;display:block;cursor:crosshair;}",
    ".aio-le-side{width:390px;max-width:44vw;background:#181b24;border-left:1px solid #2d3343;display:flex;flex-direction:column;padding:10px;gap:8px;overflow-y:auto;}",
    ".aio-le-card{background:#202430;border:1px solid #2f3545;border-radius:6px;padding:8px;display:flex;flex-direction:column;gap:6px;}",
    ".aio-le-card.active{border-color:var(--aio-acc,#386890);}",
    ".aio-le-inp,.aio-le-sel,.aio-le-ta{width:100%;box-sizing:border-box;background:#12151c;color:#f4f4f5;border:1px solid #3a4152;border-radius:4px;padding:5px 7px;font-size:12px;font-family:inherit;}",
    ".aio-le-btn{background:#27272a;color:#f4f4f5;border:1px solid #3f3f46;border-radius:5px;padding:4px 10px;font-size:11px;cursor:pointer;white-space:nowrap;}",
    ".aio-le-btn:hover{background:#3f3f46;}",
    ".aio-le-btn.acc{background:var(--aio-acc,#386890);border-color:var(--aio-acc,#386890);color:#fff;font-weight:600;}",
    ".aio-le-btn.dng{background:#451a1a;border-color:#7f1d1d;color:#fca5a5;}",
    ".aio-le-warn{background:rgba(245,158,11,.14);border:1px solid #d97706;color:#fcd34d;font-size:11px;padding:5px 8px;border-radius:5px;}",
    ".lg-node:has(.aio-root){background:transparent!important;border:none!important;box-shadow:none!important;}",
    ".lg-node:has(.aio-root) .lg-node-header{display:none!important;}",
    ".lg-node:has(.aio-root) .lg-node-widgets{padding:0!important;}",
    ".lg-node:has(.aio-root) .lg-node-widget{padding:0!important;}",
    ".lg-node:has(.aio-root) .lg-node-widget > :first-child{display:none!important;}",
    ".lg-node:has(.aio-root) [class*='image'],.lg-node:has(.aio-root) .p-galleria,.lg-node:has(.aio-root) img.comfy-img-preview{display:none!important;}",
  ].join("\n");
  document.head.appendChild(s);
}
function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

function readState(node) {
  const raw = node?.properties?.[STATE_PROP];
  let savedTheme = {};
  try { savedTheme = JSON.parse(localStorage.getItem("aio_studio_theme") || "{}"); } catch {}
  const st = { ...DEFAULT_STATE, ...savedTheme, ...(raw && typeof raw === "object" ? raw : {}) };
  if (!Array.isArray(st.loras) || st.loras.length < 3) st.loras = DEFAULT_STATE.loras.map((x) => ({ ...x }));
  if (!Array.isArray(st.seedHistory)) st.seedHistory = [];
  if (!Array.isArray(st.genHistory)) st.genHistory = [];
  return st;
}

function writeState(node, patch) {
  if (!node) return;
  node.properties = node.properties || {};
  const next = { ...readState(node), ...patch };
  node.properties[STATE_PROP] = next;
  if (patch.themeStyle !== undefined || patch.accentColor !== undefined || patch.lang !== undefined) {
    try {
      localStorage.setItem("aio_studio_theme", JSON.stringify({
        themeStyle: next.themeStyle,
        accentColor: next.accentColor,
        lang: next.lang,
      }));
    } catch {}
  }
  if (node._aioSyncOrig) node._aioSyncOrig();
}

function bindText(node, elTarget, key, prop = "textContent", suffix = "") {
  if (!node._aioI18nNodes) node._aioI18nNodes = [];
  const apply = () => {
    elTarget[prop] = tr(readState(node), key) + suffix;
  };
  apply();
  node._aioI18nNodes.push(apply);
  return elTarget;
}

function aioNotify(node, rawMsg, level = "error") {
  const wrap = node?._aioToastWrap;
  if (!wrap) return;
  const st = readState(node);
  let msg = String(rawMsg || "Unknown error").trim();
  if (/out of memory|cuda.*memory|allocation on device/i.test(msg)) {
    msg = tr(st, "errOom") + "\n(" + msg.split("\n")[0] + ")";
  }
  else if (/positive_conditioning|seedvr2/i.test(msg) && msg !== tr(st, "errNotSeedvr2")) {
    msg = tr(st, "errNotSeedvr2") + "\n(" + msg.split("\n")[0] + ")";
  }

  else if (/mat1 and mat2 shapes|size mismatch|shape .* is invalid|expected all tensors|unet.*clip|missing key|unexpected key|expects conditioning|features.*but got|cliploader|could not detect model type|state_dict|invalid shape|channels/i.test(msg)) {
    msg = tr(st, "errTensorShape") + "\n(" + msg.split("\n")[0] + ")";
  }

  wrap.innerHTML = "";
  const box = el("div", "aio-toast" + (level === "warn" ? " warn" : level === "ok" ? " ok" : ""));
  const left = el("div");
  left.style.flex = "1";
  const titleKey = level === "warn" ? "warnTitle" : level === "ok" ? "okTitle" : "errTitle";
  left.append(
    el("div", "aio-toast-title", tr(st, titleKey)),
    el("div", "aio-toast-msg", msg)
  );

  const acts = el("div", "aio-toast-acts");
  const copyBtn = el("button", "aio-hist-btn", "📋");
  copyBtn.title = "Copy";
  copyBtn.onclick = (e) => {
    e.stopPropagation();
    navigator.clipboard?.writeText(msg);
    copyBtn.textContent = "✓";
    setTimeout(() => { copyBtn.textContent = "📋"; }, 1200);
  };
  const closeBtn = el("button", "aio-hist-btn", "✕");
  closeBtn.onclick = (e) => {
    e.stopPropagation();
    box.remove();
  };
  acts.append(copyBtn, closeBtn);
  box.append(left, acts);
  wrap.appendChild(box);

  clearTimeout(node._aioToastTimer);
  node._aioToastTimer = setTimeout(() => {
    if (box.parentNode) box.remove();
  }, level === "ok" ? 3500 : 10000);
}


function installPanPassthrough(root) {
  const canvasEl = app.canvas?.canvas;
  if (!canvasEl) return;

  let activeDragButton = null;
  let activePointerId = null;
  const forwardedEvents = new WeakSet();

  const interactiveSelector = [
    ".aio-cmp",
    ".aio-prev",
    "canvas",
    "input",
    "textarea",
    "select",
    "button",
    "[contenteditable='true']",
    ".aio-dsel-list",
    ".aio-dsel-btn",
    ".aio-acc-head",
    ".aio-acc-body",
    ".aio-tog",
    ".aio-dsel-menu",
    ".aio-ref-drop",
    ".aio-info-btn",
    ".aio-info-pop"
  ].join(",");

  const forwardPointer = (e) => {
  const forwarded = new PointerEvent(e.type, {
    bubbles: true,
    cancelable: true,
    view: window,
    clientX: e.clientX,
    clientY: e.clientY,
    screenX: e.screenX,
    screenY: e.screenY,
    button: e.button,
    buttons: e.buttons,
    pointerId: e.pointerId,
    pointerType: e.pointerType,
    isPrimary: e.isPrimary,
    ctrlKey: e.ctrlKey,
    shiftKey: e.shiftKey,
    altKey: e.altKey,
    metaKey: e.metaKey
  });

  forwardedEvents.add(forwarded);
  canvasEl.dispatchEvent(forwarded);
  };

  root.addEventListener("pointerdown", (e) => {
    // Не перехватываем кнопки мыши над 3D-видоискателем камеры
    if (e.target?.closest?.(".aio-cam3d-cv")) return;
    // Средняя кнопка: перемещение холста
    if (e.button === 1) {
      activeDragButton = 1;
      activePointerId = e.pointerId;

      e.preventDefault();
      e.stopPropagation();

      forwardPointer(e);
      return;
    }

    // Левая кнопка: перемещение самой ноды
    if (e.button !== 0) return;

    // Не перехватываем взаимодействие с элементами интерфейса
    if (e.target.closest(interactiveSelector)) return;

    activeDragButton = 0;
    activePointerId = e.pointerId;

    e.preventDefault();
    e.stopPropagation();

    forwardPointer(e);
  }, true);

  // Передаём движение мыши холсту во время перетаскивания
  const onPointerMove = (e) => {
    if (forwardedEvents.has(e)) return;
    if (activeDragButton === null) return;
    if (e.pointerId !== activePointerId) return;
    e.preventDefault();
    forwardPointer(e);
  };

  const onPointerUp = (e) => {
    if (forwardedEvents.has(e)) return;
    if (activeDragButton === null) return;
    if (e.pointerId !== activePointerId) return;

    forwardPointer(e);

    activeDragButton = null;
    activePointerId = null;
  };

  const onPointerCancel = (e) => {
    if (forwardedEvents.has(e)) return;
    if (activeDragButton === null) return;
    if (e.pointerId !== activePointerId) return;

    forwardPointer(e);

    activeDragButton = null;
    activePointerId = null;
  };

  window.addEventListener("pointermove", onPointerMove, true);
  window.addEventListener("pointerup", onPointerUp, true);
  window.addEventListener("pointercancel", onPointerCancel, true);

  // Прокрутка холста
    const onWheel = (e) => {
    const target = e.target;

    // Если открыт выпадающий список с фильтрацией и у него есть скролл — скроллим его
    const dselList = target?.closest?.(".aio-dsel-list");
    if (dselList && dselList.scrollHeight > dselList.clientHeight) {
      return;
    }

    // Если в большом текстовом поле реально появилась полоса прокрутки — скроллим текст
    if (target?.tagName === "TEXTAREA" && target.scrollHeight > target.clientHeight + 2) {
      return;
    }

    // Если курсор над 3D-видоискателем камеры — отдаём колесо мыши для регулировки дистанции
    if (target?.closest?.(".aio-cam3d-cv")) {
      return;
    }

    // Если открыта история seed, история генераций или раскрытый список LoRAs и у них есть скролл — скроллим их
    const hist = target?.closest?.(".aio-hist, .aio-loras-box, .aio-gen-hist-body");
    if (hist && hist.scrollHeight > hist.clientHeight) {
      return;
    }

    // Во всех остальных случаях (над кнопками, селектами, инпутами, пустым промптом) масштабируем холст ComfyUI
    e.preventDefault();
    e.stopPropagation();

    canvasEl.dispatchEvent(new WheelEvent("wheel", {
      bubbles: true,
      cancelable: true,
      view: window,
      clientX: e.clientX,
      clientY: e.clientY,
      deltaX: e.deltaX,
      deltaY: e.deltaY,
      deltaZ: e.deltaZ,
      deltaMode: e.deltaMode,
      ctrlKey: e.ctrlKey,
      shiftKey: e.shiftKey,
      altKey: e.altKey,
      metaKey: e.metaKey
    }));
  };

  root.addEventListener("wheel", onWheel, {
    capture: true,
    passive: false
  });

  return () => {
    window.removeEventListener("pointermove", onPointerMove, true);
    window.removeEventListener("pointerup", onPointerUp, true);
    window.removeEventListener("pointercancel", onPointerCancel, true);

    root.removeEventListener("wheel", onWheel, true);
  };
}

function makeSelect(items, val, onChange) {
  const s = el("select", "aio-sel");
  const list = items && items.length ? items : ["None"];
  list.forEach((it) => {
    const o = el("option", null, it);
    o.value = it;
    if (it === val) o.selected = true;
    s.appendChild(o);
  });
  s.onchange = () => onChange(s.value);
  return s;
}

function makeFilterSelect(items, val, onChange) {
  const wrap = el("div", "aio-dsel");
  const list = items && items.length ? items : ["None"];
  let cur = list.includes(val) ? val : list[0];
  const btn = el("div", "aio-dsel-btn", cur);
  btn.title = cur;

  const menu = el("div", "aio-dsel-menu");
  const search = el("input", "aio-dsel-search");
  search.placeholder = "Filter list";
  const listBox = el("div", "aio-dsel-list");
  menu.append(search, listBox);

  const renderOpts = (q = "") => {
    listBox.innerHTML = "";
    const low = q.trim().toLowerCase();
    const filtered = low ? list.filter((it) => it.toLowerCase().includes(low)) : list;
    filtered.forEach((it) => {
      const opt = el("div", "aio-dsel-opt" + (it === cur ? " sel" : ""), it);
      opt.title = it;
      opt.onclick = (e) => {
        e.stopPropagation();
        cur = it;
        btn.textContent = cur;
        btn.title = cur;
        wrap.classList.remove("open");
        onChange(cur);
      };
      listBox.appendChild(opt);
    });
  };

  search.oninput = () => renderOpts(search.value);
  search.onclick = (e) => e.stopPropagation();
  search.onkeydown = (e) => {
    if (e.key === "Escape") wrap.classList.remove("open");
    e.stopPropagation();
  };

  btn.onclick = (e) => {
    e.stopPropagation();
    const wasOpen = wrap.classList.contains("open");
    document.querySelectorAll(".aio-acc-body.open").forEach((x) => x.classList.remove("open"));
    document.querySelectorAll(".aio-dsel.open").forEach((x) => x.classList.remove("open"));
    if (!wasOpen) {
      search.value = "";
      renderOpts("");
      wrap.classList.add("open");
      setTimeout(() => {
        search.focus();
        const selEl = listBox.querySelector(".sel");
        if (selEl) selEl.scrollIntoView({ block: "nearest" });
      }, 10);
    }
  };
  menu.onclick = (e) => e.stopPropagation();

  wrap.append(btn, menu);
  return wrap;
}

function closeAllInfoPops() {
  document.querySelectorAll(".aio-info-pop").forEach((p) => p.remove());
  document.querySelectorAll(".aio-info-btn.active").forEach((b) => b.classList.remove("active"));
}

window.addEventListener("pointerdown", (e) => {
  if (!e.target?.closest?.(".aio-info-btn") && !e.target?.closest?.(".aio-info-pop")) {
    closeAllInfoPops();
  }
}, true);

function makeInfoBtn(node, tipKey) {
  const btn = el("span", "aio-info-btn", "ⓘ");
  btn.onclick = (e) => {
    e.stopPropagation();
    const wasActive = btn.classList.contains("active");
    closeAllInfoPops();
    if (wasActive) return;

    const rootEl = node._aioRootEl || btn.closest(".aio-root");
    if (!rootEl) return;

    btn.classList.add("active");
    const pop = el("div", "aio-info-pop", tr(readState(node), tipKey));
    pop.onclick = (ev) => ev.stopPropagation();
    rootEl.appendChild(pop);

    let x = 0;
    let y = 0;
    let cur = btn;
    while (cur && cur !== rootEl) {
      x += cur.offsetLeft;
      y += cur.offsetTop;
      cur = cur.offsetParent;
    }

    const popW = pop.offsetWidth || 265;
    const popH = pop.offsetHeight || 80;
    const rootW = rootEl.offsetWidth || 1160;
    const rootH = rootEl.offsetHeight || 608;

    let left = x + btn.offsetWidth / 2 - popW / 2;
    let top = y + btn.offsetHeight + 6;

    if (left < 8) left = 8;
    if (left + popW > rootW - 8) left = rootW - popW - 8;
    if (top + popH > rootH - 8) top = Math.max(8, y - popH - 6);

    pop.style.left = Math.round(left) + "px";
    pop.style.top = Math.round(top) + "px";
  };
  return btn;
}

function makeToggle(on, onChange) {
  const t = el("div", "aio-tog" + (on ? " on" : ""));
  t.onclick = (e) => {
    e.stopPropagation();
    const next = !t.classList.contains("on");
    t.classList.toggle("on", next);
    onChange(next);
  };
  return t;
}

function calcOreXDims(st) {
  const mult = Number(st.mult) || 16;
  const basePixels = 1024 * 1024;
  let ratio = 1;
  if (st.format === "Custom") {
    const cw = Number(st.width) || 1024;
    const ch = Number(st.height) || 1024;
    ratio = cw / ch;
  } else {
    const parts = String(st.format || "1:1").split(":");
    const rw = Number(parts.at(0)) || 1;
    const rh = Number(parts.at(1)) || 1;
    ratio = rw / rh;
  }
  const target = (Number(st.mpx) || 1.0) * basePixels;
  const hBase = Math.sqrt(target / ratio);
  const wBase = hBase * ratio;
  return {
    w: Math.max(mult, Math.round(wBase / mult) * mult),
    h: Math.max(mult, Math.round(hBase / mult) * mult),
  };
}

function buildCol1(node, st, lists) {
  const col = el("div", "aio-col");

  const mHead = el("div", "aio-lbl");
  const mLeft = el("div", "aio-row");
  mLeft.style.gap = "4px";
  mLeft.append(bindText(node, el("span"), "model"), makeInfoBtn(node, "tip_model"));
  mHead.appendChild(mLeft);
  const mChecks = el("div", "aio-row");
  const filterModels = (isGguf) => {
    const all = lists.models || [];
    const filtered = isGguf
      ? all.filter((m) => m.toLowerCase().endsWith(".gguf"))
      : all.filter((m) => !m.toLowerCase().endsWith(".gguf"));
    return ["None", ...filtered];
  };

  const modelSel = makeSelect(filterModels(!!st.isGGUF), st.model || "None", (v) => writeState(node, { model: v === "None" ? "" : v }));

  const refreshModelOptions = (isGguf) => {
    const items = filterModels(isGguf);
    const curVal = modelSel.value;
    modelSel.innerHTML = "";
    items.forEach((v) => {
      const o = el("option", null, v);
      o.value = v;
      modelSel.appendChild(o);
    });
    if (items.includes(curVal)) {
      modelSel.value = curVal;
    } else {
      modelSel.value = "None";
      writeState(node, { model: "" });
    }
  };
  const chkG = document.createElement("input"); chkG.type = "checkbox"; chkG.checked = !!st.isGGUF;
  const chkD = document.createElement("input"); chkD.type = "checkbox"; chkD.checked = !!st.isDiffusion;
  chkG.onchange = () => {
    chkG.checked = true;
    chkD.checked = false;
    writeState(node, { isGGUF: true, isDiffusion: false });
    refreshModelOptions(true);
  };
  chkD.onchange = () => {
    chkD.checked = true;
    chkG.checked = false;
    writeState(node, { isGGUF: false, isDiffusion: true });
    refreshModelOptions(false);
  };
  const lG = el("label", "aio-chk"); lG.append(chkG, document.createTextNode("GGUF"));
  const lD = el("label", "aio-chk"); lD.append(chkD, document.createTextNode("DIFFUSION"));
  mChecks.append(lG, lD);

  col.style.justifyContent = "space-between";
  col.style.gap = "4px";
  mHead.appendChild(mChecks);
  const gModel = el("div", "aio-grp"); gModel.append(mHead, modelSel);
  col.appendChild(gModel);

  const filterClips = (isGguf) => {
    const all = lists.clips || [];
    const filtered = isGguf
      ? all.filter((c) => c.toLowerCase().endsWith(".gguf"))
      : all.filter((c) => !c.toLowerCase().endsWith(".gguf"));
    return ["None", ...filtered];
  };

  const cHead = el("div", "aio-lbl");
  const cLeft = el("div", "aio-row");
  cLeft.style.gap = "4px";
  cLeft.append(bindText(node, el("span"), "clip"), makeInfoBtn(node, "tip_clip"));
  cHead.appendChild(cLeft);
  const cChecks = el("div", "aio-row");
  const clipSel = makeSelect(filterClips(!!st.isClipGGUF), st.clip, (v) => writeState(node, { clip: v }));

  const refreshClipOptions = (isGguf) => {
    const items = filterClips(isGguf);
    const curVal = clipSel.value;
    clipSel.innerHTML = "";
    items.forEach((v) => {
      const o = el("option", null, v);
      o.value = v;
      clipSel.appendChild(o);
    });
    if (items.includes(curVal)) {
      clipSel.value = curVal;
    } else {
      const nextVal = items.length > 1 ? items[1] : "None";
      clipSel.value = nextVal;
      writeState(node, { clip: nextVal });
    }
  };

  const chkCG = document.createElement("input"); chkCG.type = "checkbox"; chkCG.checked = !!st.isClipGGUF;
  const chkCS = document.createElement("input"); chkCS.type = "checkbox"; chkCS.checked = st.isClipStd !== false && !st.isClipGGUF;
  chkCG.onchange = () => {
    chkCG.checked = true;
    chkCS.checked = false;
    writeState(node, { isClipGGUF: true, isClipStd: false });
    refreshClipOptions(true);
  };
  chkCS.onchange = () => {
    chkCS.checked = true;
    chkCG.checked = false;
    writeState(node, { isClipGGUF: false, isClipStd: true });
    refreshClipOptions(false);
  };
  const lCG = el("label", "aio-chk"); lCG.append(chkCG, document.createTextNode("GGUF"));
  const lCS = el("label", "aio-chk"); lCS.append(chkCS, document.createTextNode("CLIP"));
  cChecks.append(lCG, lCS);
  cHead.appendChild(cChecks);
  const gClip = el("div", "aio-grp"); gClip.append(cHead, clipSel);
  const vLbl = el("div", "aio-lbl");
  const vLeft = el("div", "aio-row");
  vLeft.style.gap = "4px";
  vLeft.append(bindText(node, el("span"), "vae"), makeInfoBtn(node, "tip_vae"));
  vLbl.appendChild(vLeft);
  const gVae = el("div", "aio-grp"); gVae.append(vLbl, makeSelect(new Array("None", "Baked / Auto", ...lists.vaes), st.vae || "None", (v) => writeState(node, { vae: v === "None" ? "" : v })));
  const gTurbo = el("div", "aio-grp");
  gTurbo.appendChild(bindText(node, el("div", "aio-lbl"), "turboLora"));
  const tRow = el("div", "aio-lora-row");
  const tSel = makeSelect(new Array("None", ...lists.loras), st.turboLora, (v) => writeState(node, { turboLora: v }));
  const tWInp = el("input", "aio-inp");
  tWInp.type = "number"; tWInp.step = "0.05"; tWInp.value = st.turboLoraWeight ?? 1.0;
  tWInp.onchange = () => writeState(node, { turboLoraWeight: parseFloat(tWInp.value) || 1.0 });
  const tTog = makeToggle(st.turboLoraOn !== false, (v) => writeState(node, { turboLoraOn: v }));
  tRow.append(tSel, tWInp, tTog);
  gTurbo.appendChild(tRow);
  const gLoras = el("div", "aio-grp");
  gLoras.style.gap = "4px";
  const lorasHead = el("div", "aio-lbl");
  const lorasTitle = bindText(node, el("span"), "loras");
  const lorasActs = el("div", "aio-row");
  lorasActs.style.gap = "4px";
  const addLoraBtn = el("button", "aio-hist-btn", "+");
  addLoraBtn.title = "Добавить слот LoRA (до 20)";
  const clrLorasBtn = el("button", "aio-hist-btn", "✕");
  clrLorasBtn.title = "Сбросить список LoRAs";
  lorasActs.append(addLoraBtn, clrLorasBtn);
  lorasHead.append(lorasTitle, lorasActs);
  gLoras.appendChild(lorasHead);

  const lorasWrap = el("div", "aio-loras-wrap");
  const lorasBox = el("div", "aio-loras-box");
  const lorasMoreBtn = el("button", "aio-hist-more");
  lorasMoreBtn.style.display = "none";
  lorasWrap.append(lorasBox, lorasMoreBtn);
  const setLorasExpanded = (open) => {
    const cur = readState(node);
    if (!open || cur.loras.length <= 3) {
      lorasWrap.classList.remove("expanded");
    } else {
      lorasWrap.classList.add("expanded");
    }
    node._aioRenderLoras();
  };
  node._aioCloseLoras = () => {
    if (lorasWrap.classList.contains("expanded")) setLorasExpanded(false);
  };

  node._aioRenderLoras = (availLoras = null) => {
    if (availLoras) lists.loras = availLoras;
    lorasBox.innerHTML = "";
    const cur = readState(node);
    const total = cur.loras.length;
    const isExp = lorasWrap.classList.contains("expanded") && total > 3;

    if (total > 3) {
      lorasMoreBtn.style.display = "block";
      lorasMoreBtn.textContent = isExp ? "▴" : "▾ +" + (total - 3);
    } else {
      lorasMoreBtn.style.display = "none";
      lorasWrap.classList.remove("expanded");
    }

    const visibleCount = isExp ? total : Math.min(3, total);
    for (let idx = 0; idx < visibleCount; idx++) {
      const lr = cur.loras[idx];
      const r = el("div", "aio-lora-row has-del");
      const delBtn = el("button", "aio-lora-del", "🗑");
      delBtn.title = total > 3 ? "Удалить слот LoRA" : "Очистить слот";
      delBtn.onclick = (e) => {
        e.stopPropagation();
        const listNow = [...readState(node).loras];
        if (listNow.length > 3) {
          listNow.splice(idx, 1);
        } else {
          listNow[idx] = { name: "None", weight: 1.0, on: false };
        }
        writeState(node, { loras: listNow });
        setLorasExpanded(listNow.length > 3 && lorasWrap.classList.contains("expanded"));
      };
      const sel = makeSelect(new Array("None", ...lists.loras), lr.name, (v) => {
        const next = [...readState(node).loras];
        next[idx] = { ...next[idx], name: v };
        writeState(node, { loras: next });
      });
      const wInp = el("input", "aio-inp");
      wInp.type = "number"; wInp.step = "0.05"; wInp.value = lr.weight;
      wInp.onchange = () => {
        const next = [...readState(node).loras];
        next[idx] = { ...next[idx], weight: parseFloat(wInp.value) || 1.0 };
        writeState(node, { loras: next });
      };
      const tog = makeToggle(lr.on, (v) => {
        const next = [...readState(node).loras];
        next[idx] = { ...next[idx], on: v };
        writeState(node, { loras: next });
      });
      r.append(delBtn, sel, wInp, tog);
      lorasBox.appendChild(r);
    }
    if (isExp) {
      lorasBox.appendChild(lorasMoreBtn);
    } else if (lorasMoreBtn.parentNode !== lorasWrap) {
      lorasWrap.appendChild(lorasMoreBtn);
    }
  };

  addLoraBtn.onclick = (e) => {
    e.stopPropagation();
    const cur = readState(node);
    if (cur.loras.length >= 20) return;
    const next = [...cur.loras, { name: "None", weight: 1.0, on: false }];
    writeState(node, { loras: next });
    setLorasExpanded(true);
    setTimeout(() => { lorasBox.scrollTop = lorasBox.scrollHeight; }, 10);
  };

  clrLorasBtn.onclick = (e) => {
    e.stopPropagation();
    writeState(node, { loras: DEFAULT_STATE.loras.map((x) => ({ name: "None", weight: 1.0, on: false })) });
    setLorasExpanded(false);
  };

  lorasMoreBtn.onclick = (e) => {
    e.stopPropagation();
    setLorasExpanded(!lorasWrap.classList.contains("expanded"));
  };
  lorasWrap.onclick = (e) => e.stopPropagation();
  node._aioRenderLoras();
  gLoras.appendChild(lorasWrap);
  col.append(gClip, gVae, gTurbo, gLoras);
  const ratios = new Array(
    { val: "1:1", lbl: "■ 1:1" },
    { val: "5:4", lbl: "▬ 5:4" },
    { val: "4:3", lbl: "▬ 4:3" },
    { val: "3:2", lbl: "▬ 3:2" },
    { val: "16:9", lbl: "▬ 16:9" },
    { val: "2:1", lbl: "▬ 2:1" },
    { val: "21:9", lbl: "▬ 21:9" },
    { val: "4:5", lbl: "▮ 4:5" },
    { val: "3:4", lbl: "▮ 3:4" },
    { val: "2:3", lbl: "▮ 2:3" },
    { val: "9:16", lbl: "▮ 9:16" },
    { val: "1:2", lbl: "▮ 1:2" },
    { val: "9:21", lbl: "▮ 9:21" },
    { val: "Custom", lbl: "✎ Custom" }
  );
  const mults = new Array("8", "16", "32", "64");

  const mpxInp = el("input", "aio-inp"); mpxInp.type = "number"; mpxInp.step = "0.05"; mpxInp.value = st.mpx;
  const batInp = el("input", "aio-inp"); batInp.type = "number"; batInp.step = "1"; batInp.value = st.batch;
  const fmtSel = el("select", "aio-sel");
  ratios.forEach((rt) => {
    const o = el("option", null, rt.lbl);
    o.value = rt.val;
    if (rt.val === st.format) o.selected = true;
    fmtSel.appendChild(o);
  });
  fmtSel.onchange = () => syncDims("preset");
  const wInp = el("input", "aio-inp"); wInp.type = "number"; wInp.step = "8"; wInp.value = st.width;
  const hInp = el("input", "aio-inp"); hInp.type = "number"; hInp.step = "8"; hInp.value = st.height;
  const mulSel = makeSelect(mults, String(st.mult || 16), () => syncDims("preset"));

  const cv = document.createElement("canvas");
  cv.style.cssText = "width:100%;height:100%;display:block;cursor:crosshair;";

  function drawGrid() {
    const cur = readState(node);
    const W = cv.clientWidth || 240;
    const H = cv.clientHeight || 90;
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const tObj = AIO_THEMES[cur.themeStyle] || AIO_THEMES.obsidian;
    const ctx = cv.getContext("2d");
    ctx.fillStyle = tObj.card;
    ctx.fillRect(0, 0, W, H);
    const sc = Math.min((W - 20) / Math.max(2300, cur.width), (H - 16) / Math.max(2300, cur.height));
    const cx = W / 2, cy = H / 2, gs = Math.max(8, 128 * sc);
    ctx.save();
    ctx.globalAlpha = 0.08;
    ctx.strokeStyle = tObj.txt;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = cx; x < W; x += gs) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
    for (let x = cx - gs; x > 0; x -= gs) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
    for (let y = cy; y < H; y += gs) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
    for (let y = cy - gs; y > 0; y -= gs) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
    ctx.stroke();
    ctx.restore();
    const bw = cur.width * sc, bh = cur.height * sc;
    const bx = cx - bw / 2, by = cy - bh / 2;
    const accCol = cur.accentColor || tObj.acc;
    ctx.save();
    ctx.globalAlpha = 0.10;
    ctx.fillStyle = accCol;
    ctx.fillRect(bx, by, bw, bh);
    ctx.restore();
    ctx.strokeStyle = accCol;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx, by, bw, bh);
    ctx.strokeStyle = accCol;
    ctx.beginPath();
    ctx.moveTo(cx - 6, cy); ctx.lineTo(cx + 6, cy);
    ctx.moveTo(cx, cy - 6); ctx.lineTo(cx, cy + 6);
    ctx.stroke();
    ctx.font = "bold 11px ui-monospace,Consolas,monospace";
    ctx.textAlign = "center";
    ctx.fillStyle = tObj.txt;
    ctx.fillText(cur.width + " × " + cur.height + " px", cx, cy + bh / 2 - 5);
  }
  node._aioDrawGrid = drawGrid;

  function syncDims(mode, customRatio) {
    const cur = readState(node);
    cur.mpx = parseFloat(mpxInp.value) || 1.0;
    cur.batch = parseInt(batInp.value, 10) || 1;
    cur.format = fmtSel.value;
    cur.mult = parseInt(mulSel.value, 10) || 16;
    const m = cur.mult;
    const target = cur.mpx * 1024 * 1024;

    if (mode === "drag" && customRatio > 0) {
      cur.format = "Custom";
      fmtSel.value = "Custom";
      const hBase = Math.sqrt(target / customRatio);
      const wBase = hBase * customRatio;
      cur.width = Math.max(m, Math.round(wBase / m) * m);
      cur.height = Math.max(m, Math.round(hBase / m) * m);
    } else if (mode === "manual") {
      cur.format = "Custom";
      fmtSel.value = "Custom";
      cur.width = Math.max(m, Math.round((parseInt(wInp.value, 10) || 1024) / m) * m);
      cur.height = Math.max(m, Math.round((parseInt(hInp.value, 10) || 1024) / m) * m);
      cur.mpx = parseFloat(((cur.width * cur.height) / (1024 * 1024)).toFixed(2));
      mpxInp.value = cur.mpx;
    } else {
      const d = calcOreXDims(cur);
      cur.width = d.w;
      cur.height = d.h;
    }
    wInp.value = cur.width;
    hInp.value = cur.height;
    writeState(node, cur);
    drawGrid();
  }

  mpxInp.oninput = () => syncDims("preset");
  batInp.onchange = () => syncDims("preset");
  wInp.onchange = () => syncDims("manual");
  hInp.onchange = () => syncDims("manual");

  let dragMode = null;
  let dragScale = 1;
  let dragStartW = 1024;
  let dragStartH = 1024;

  function hitEdge(e) {
    const r = cv.getBoundingClientRect();
    const cur = readState(node);
    const mx = e.clientX - r.left;
    const my = e.clientY - r.top;
    const sc = Math.min((r.width - 20) / Math.max(2300, cur.width), (r.height - 16) / Math.max(2300, cur.height));
    const cx = r.width / 2, cy = r.height / 2;
    const bw = cur.width * sc, bh = cur.height * sc;
    const L = cx - bw / 2, R = cx + bw / 2, T = cy - bh / 2, B = cy + bh / 2;
    const hr = 10;
    const onL = Math.abs(mx - L) < hr, onR = Math.abs(mx - R) < hr;
    const onT = Math.abs(my - T) < hr, onB = Math.abs(my - B) < hr;
    const inX = mx > L - hr && mx < R + hr, inY = my > T - hr && my < B + hr;
    if (onL && onT) return "tl";
    if (onR && onT) return "tr";
    if (onL && onB) return "bl";
    if (onR && onB) return "br";
    if (onL && inY) return "l";
    if (onR && inY) return "r";
    if (onT && inX) return "t";
    if (onB && inX) return "b";
    return null;
  }
  cv.onpointerdown = (e) => {
    if (e.button !== 0) return;
    const hit = hitEdge(e);
    if (!hit) return;
    dragMode = hit;
    const r = cv.getBoundingClientRect();
    const cur = readState(node);
    dragScale = Math.min((r.width - 20) / Math.max(2300, cur.width), (r.height - 16) / Math.max(2300, cur.height)) || 1;
    dragStartW = cur.width;
    dragStartH = cur.height;
    cv.setPointerCapture(e.pointerId);
  };
  cv.onpointerup = () => {
    dragMode = null;
    cv.style.cursor = "default";
  };
  cv.onpointermove = (e) => {
    if (!dragMode) {
      const hit = hitEdge(e);
      const curs = { tl: "nwse-resize", br: "nwse-resize", tr: "nesw-resize", bl: "nesw-resize", t: "ns-resize", b: "ns-resize", l: "ew-resize", r: "ew-resize" };
      cv.style.cursor = hit ? curs[hit] : "default";
      return;
    }
    const r = cv.getBoundingClientRect();
    const dx = Math.max(64, Math.abs(e.clientX - r.left - r.width / 2) * 2 / dragScale);
    const dy = Math.max(64, Math.abs(e.clientY - r.top - r.height / 2) * 2 / dragScale);
    if (dragMode === "l" || dragMode === "r") {
      wInp.value = Math.round(dx);
      hInp.value = dragStartH;
      syncDims("manual");
    } else if (dragMode === "t" || dragMode === "b") {
      wInp.value = dragStartW;
      hInp.value = Math.round(dy);
      syncDims("manual");
    } else {
      syncDims("drag", dx / dy);
    }
  };
  const mkBox = (key, elCtrl) => {
    const b = el("div");
    const lbl = el("div", "aio-lbl");
    const left = el("div", "aio-row");
    left.style.gap = "4px";
    left.appendChild(bindText(node, el("span"), key));
    if (key === "mpx") left.appendChild(makeInfoBtn(node, "tip_dims"));
    lbl.appendChild(left);
    b.append(lbl, elCtrl);
    return b;
  };
  const g3a = el("div", "aio-grid3");
  g3a.append(mkBox("mpx", mpxInp), mkBox("batch", batInp), mkBox("format", fmtSel));
  const g3b = el("div", "aio-grid3");
  g3b.append(mkBox("width", wInp), mkBox("height", hInp), mkBox("mult", mulSel));
  const aspWrap = el("div", "aio-aspect-box");
  aspWrap.style.padding = "0";
  aspWrap.style.overflow = "hidden";
  aspWrap.appendChild(cv);
  const gDims = el("div", "aio-grp");
  gDims.style.gap = "5px";
  gDims.append(g3a, g3b, aspWrap);
  col.appendChild(gDims);
  setTimeout(() => syncDims("preset"), 30);
  return col;
}

function makeSliderRow(node, key, min, max, step, val, onChange) {
  const r = el("div", "aio-sl-row");
  r.appendChild(bindText(node, el("span"), key));
  const sl = document.createElement("input");
  sl.type = "range"; sl.min = min; sl.max = max; sl.step = step; sl.value = val;
  const num = el("input", "aio-inp");
  num.type = "number"; num.step = step; num.value = val;
  sl.oninput = () => { num.value = sl.value; onChange(parseFloat(sl.value)); };
  num.onchange = () => { sl.value = num.value; onChange(parseFloat(num.value)); };
  r.append(sl, num);
  return r;
}

function makeAccordion(node, key, on, onToggle, bodyRows, tipKey = null) {
  const wrap = el("div", "aio-acc-wrap");
  if (tipKey) {
    const topBar = el("div", "aio-row");
    topBar.style.marginBottom = "2px";
    topBar.appendChild(makeInfoBtn(node, tipKey));
    wrap.appendChild(topBar);
  }
  const head = el("div", "aio-acc-head");
  const left = bindText(node, el("span"), key, "textContent", " ▾");
  const tog = makeToggle(on, onToggle);
  head.append(left, tog);
  const body = el("div", "aio-acc-body");
  bodyRows.forEach((b) => body.appendChild(b));
  head.onclick = (e) => {
    e.stopPropagation();
    const wasOpen = body.classList.contains("open");
    document.querySelectorAll(".aio-acc-body.open").forEach((elOpen) => elOpen.classList.remove("open"));
    if (!wasOpen) body.classList.add("open");
  };
  body.onclick = (e) => e.stopPropagation();
  wrap.append(head, body);
  return wrap;
}

function buildCol2(node, st, lists) {
  const col = el("div", "aio-col");
  col.style.justifyContent = "space-between";

  const gSamp = el("div", "aio-grp");
  const sampLbl = el("div", "aio-lbl");
  const sampLeft = el("div", "aio-row");
  sampLeft.style.gap = "4px";
  sampLeft.append(bindText(node, el("span"), "sampler"), makeInfoBtn(node, "tip_sampler"));
  sampLbl.appendChild(sampLeft);
  gSamp.append(sampLbl, makeSelect(lists.samplers, st.sampler, (v) => writeState(node, { sampler: v })));
  const gSched = el("div", "aio-grp");
  gSched.append(bindText(node, el("div", "aio-lbl"), "scheduler"), makeSelect(lists.schedulers, st.scheduler, (v) => writeState(node, { scheduler: v })));
  const gSliders = el("div", "aio-grp");
  gSliders.style.gap = "5px";
  gSliders.append(
    makeSliderRow(node, "step", 1, 100, 1, st.steps, (v) => writeState(node, { steps: v })),
    makeSliderRow(node, "cfg", 0, 20, 0.5, st.cfg, (v) => writeState(node, { cfg: v })),
    makeSliderRow(node, "denoise", 0, 1, 0.05, st.denoise, (v) => writeState(node, { denoise: v }))
  );
  col.append(gSamp, gSched, gSliders);

  const gAcc = el("div", "aio-grp");
  gAcc.style.gap = "5px";
  gAcc.append(
    makeAccordion(node, "grain", st.grainOn, (v) => writeState(node, { grainOn: v }), new Array(
      makeSliderRow(node, "intensity", 0, 1, 0.01, st.grainIntensity ?? 0.05, (v) => writeState(node, { grainIntensity: v })),
      makeSliderRow(node, "scale", 1, 100, 1, st.grainScale ?? 3, (v) => writeState(node, { grainScale: v })),
      makeSliderRow(node, "temp", -100, 100, 1, st.grainTemp ?? 0, (v) => writeState(node, { grainTemp: v })),
      makeSliderRow(node, "vignette", 0, 1, 0.01, st.grainVignette ?? 0.15, (v) => writeState(node, { grainVignette: v }))
    ), "tip_grain"),
    makeAccordion(node, "seedvr2", st.seedvr2On, (v) => writeState(node, { seedvr2On: v }), new Array(
      bindText(node, el("div", "aio-lbl"), "svrModel"),
      (node._aioSvrModelSel = makeSelect(new Array("Auto / None", ...lists.models), st.svrModel || "Auto / None", (v) => writeState(node, { svrModel: v }))),
      bindText(node, el("div", "aio-lbl"), "svrVae"),
      (node._aioSvrVaeSel = makeSelect(new Array("Auto / None", ...lists.vaes), st.svrVae || "Auto / None", (v) => writeState(node, { svrVae: v }))),
      makeSliderRow(node, "scale", 1, 4, 0.25, st.svrScale ?? 2.0, (v) => writeState(node, { svrScale: v })),
      makeSliderRow(node, "tile", 256, 1024, 64, st.svrTile ?? 512, (v) => writeState(node, { svrTile: v })),
      bindText(node, el("div", "aio-lbl"), "colorFix"),
      makeSelect(new Array("lab", "wavelet", "adain", "none"), st.svrColor || "lab", (v) => writeState(node, { svrColor: v }))
    ), "tip_seedvr2"),
    makeAccordion(node, "slg", st.slgOn, (v) => writeState(node, { slgOn: v }), new Array(
      bindText(node, el("div", "aio-lbl"), "doubleLayers"),
      (() => { const i = el("input", "aio-inp"); i.placeholder = "7, 8, 9"; i.value = st.slgDouble || ""; i.onchange = () => writeState(node, { slgDouble: i.value }); return i; })(),
      bindText(node, el("div", "aio-lbl"), "singleLayers"),
      (() => { const i = el("input", "aio-inp"); i.placeholder = "22"; i.value = st.slgSingle ?? "22"; i.onchange = () => writeState(node, { slgSingle: i.value }); return i; })(),
      makeSliderRow(node, "startPct", 0, 1, 0.05, st.slgStart ?? 0.0, (v) => writeState(node, { slgStart: v })),
      makeSliderRow(node, "endPct", 0, 1, 0.05, st.slgEnd ?? 0.5, (v) => writeState(node, { slgEnd: v }))
    ), "tip_slg"),
    makeAccordion(node, "flowShift", st.shiftOn, (v) => writeState(node, { shiftOn: v }), new Array(
      makeSliderRow(node, "shift", 0.5, 12.0, 0.25, st.shiftVal ?? 5.0, (v) => writeState(node, { shiftVal: v })),
      bindText(node, el("div", "aio-lbl"), "sampling"),
      makeSelect(new Array("flow", "const"), st.shiftSampling || "flow", (v) => writeState(node, { shiftSampling: v }))
    ), "tip_flow"),
    (() => {
      const COLS = { object: { s: "#38bdf8", f: "rgba(56,189,248,0.22)" }, character: { s: "#f66744", f: "rgba(246,103,68,0.22)" }, text: { s: "#4ade80", f: "rgba(74,222,128,0.22)" } };
      const layInfo = el("div", "aio-lbl", "1024×1024 • Рамок: 0");
      const miniBox = el("div");
      miniBox.style.cssText = "width:100%;height:165px;background:#0b0d12;border:1px solid var(--aio-brd);border-radius:6px;overflow:hidden;position:relative;";
      const mCv = document.createElement("canvas");
      mCv.style.cssText = "width:100%;height:100%;display:block;cursor:crosshair;";
      miniBox.appendChild(mCv);

      const btnRow = el("div", "aio-row");
      btnRow.style.gap = "5px";
      const clrLayBtn = el("button", "aio-btn", "🗑");
      clrLayBtn.title = "Очистить канвас";
      clrLayBtn.style.cssText = "padding:5px 9px;flex:none;background:#3a1818;border-color:#7f1d1d;color:#fca5a5;";
      const bgLayBtn = el("button", "aio-btn", "🖼");
      bgLayBtn.title = "Показать / скрыть фон референса";
      bgLayBtn.style.cssText = "padding:5px 8px;flex:none;";
      const openLayBtn = el("button", "aio-btn primary", "⛶ Развернуть");
      openLayBtn.style.cssText = "flex:1;padding:5px 8px;";
      btnRow.append(clrLayBtn, bgLayBtn, openLayBtn);

      const wrap = makeAccordion(node, "layout", st.layoutOn !== false, (v) => writeState(node, { layoutOn: v }), [layInfo, miniBox, btnRow], "tip_layout");
      const headEl = wrap.querySelector(".aio-acc-head");
      const headSpan = headEl?.querySelector("span");

      const getSyncedDraft = () => {
        const cur = readState(node);
        const W = Math.max(64, Number(cur.width) || 1024);
        const H = Math.max(64, Number(cur.height) || 1024);
        const saved = cur.layoutDraft;
        return {
          schema_version: 1,
          width: W,
          height: H,
          summary_caption: node._aioPromptEl?.value || cur.prompt || "",
          items: Array.isArray(saved?.items) ? saved.items.map((it, i) => {
            const sx = (saved.width && saved.width !== W) ? W / saved.width : 1;
            const sy = (saved.height && saved.height !== H) ? H / saved.height : 1;
            const b = Array.isArray(it.bbox) && it.bbox.length === 4 ? it.bbox : new Array(0, 0, 100, 100);
            return {
              id: String(it.id || ("box_" + Math.random().toString(36).slice(2, 10))),
              label: ["object", "character", "text"].includes(it.label) ? it.label : "object",
              caption: String(it.caption || ""),
              text: it.label === "text" ? String(it.text || "") : "",
              bbox: [Math.round(b[0] * sx), Math.round(b[1] * sy), Math.round(b[2] * sx), Math.round(b[3] * sy)],
              z_index: i,
            };
          }) : [],
        };
      };

      let mSelId = null, mGeom = { ox: 0, oy: 0, sc: 1 }, mDrag = null, mDraft = null;

      const drawMini = () => {
        const d = mDraft || getSyncedDraft();
        if (!mSelId && d.items.length) mSelId = d.items[0].id;
        const r = mCv.getBoundingClientRect();
        const W = Math.max(160, Math.round(r.width || 220));
        const H = Math.max(120, Math.round(r.height || 165));
        if (mCv.width !== W || mCv.height !== H) { mCv.width = W; mCv.height = H; }
        const ctx = mCv.getContext("2d");
        ctx.clearRect(0, 0, W, H);
        const sc = Math.min((W - 10) / d.width, (H - 10) / d.height);
        const rw = d.width * sc, rh = d.height * sc;
        const ox = (W - rw) * 0.5, oy = (H - rh) * 0.5;
        mGeom = { ox, oy, sc };
        ctx.fillStyle = "#161922";
        ctx.fillRect(ox, oy, rw, rh);
        const bgImg = node._aioRefPrev?.querySelector("img");
        if (readState(node).layoutBg !== false && bgImg && bgImg.complete) ctx.drawImage(bgImg, ox, oy, rw, rh);
        ctx.strokeStyle = "rgba(255,255,255,0.28)";
        ctx.strokeRect(ox, oy, rw, rh);
        d.items.forEach((it, idx) => {
          const [x1, y1, x2, y2] = it.bbox;
          const sx = ox + x1 * sc, sy = oy + y1 * sc, sw = (x2 - x1) * sc, sh = (y2 - y1) * sc;
          const c = COLS[it.label] || COLS.object;
          const isS = it.id === mSelId;
          ctx.fillStyle = c.f;
          ctx.fillRect(sx, sy, sw, sh);
          ctx.strokeStyle = isS ? "#fff" : c.s;
          ctx.lineWidth = isS ? 2 : 1.3;
          ctx.strokeRect(sx, sy, sw, sh);
          ctx.font = "bold 10px sans-serif";
          ctx.fillStyle = "rgba(10,12,18,0.85)";
          ctx.fillRect(sx, sy >= 13 ? sy - 12 : sy + 1, 20, 11);
          ctx.fillStyle = c.s;
          ctx.fillText("#" + (idx + 1), sx + 3, (sy >= 13 ? sy - 12 : sy + 1) + 9);
        });
      };

      const syncLayUI = () => {
        const cur = readState(node);
        const cnt = cur.layoutDraft?.items?.length || 0;
        const baseTitle = cur.lang === "en" ? "Layout" : (cur.lang === "zh" ? "布局控制" : "Layout (Разметка)");
        if (headSpan) headSpan.textContent = (cnt > 0 ? `${baseTitle} (${cnt})` : baseTitle) + " ▾";
        const boxWord = cur.lang === "en" ? "Boxes" : (cur.lang === "zh" ? "框数" : "Рамок");
        layInfo.textContent = `${cur.width || 1024}×${cur.height || 1024} • ${boxWord}: ${cnt}`;
        const bgOn = cur.layoutBg !== false;
        bgLayBtn.style.borderColor = bgOn ? "var(--aio-acc)" : "";
        bgLayBtn.style.background = bgOn ? "rgba(var(--aio-acc-rgb),.22)" : "";
        bgLayBtn.style.color = bgOn ? "#fff" : "";
        bgLayBtn.style.opacity = bgOn ? "1" : "0.6";
        bgLayBtn.title = cur.lang === "en" ? "Toggle reference background" : (cur.lang === "zh" ? "显示/隐藏参考图背景" : "Показать / скрыть фон референса");
        clrLayBtn.title = cur.lang === "en" ? "Clear canvas" : (cur.lang === "zh" ? "清空画布" : "Очистить канвас");
        openLayBtn.textContent = cur.lang === "en" ? "⛶ Expand" : (cur.lang === "zh" ? "⛶ 展开" : "⛶ Развернуть");
        requestAnimationFrame(drawMini);
      };
      bgLayBtn.onclick = (e) => {
        e.stopPropagation();
        writeState(node, { layoutBg: readState(node).layoutBg === false });
        syncLayUI();
      };
      syncLayUI();
      if (!node._aioI18nNodes) node._aioI18nNodes = [];
      node._aioI18nNodes.push(syncLayUI);
      if (headEl) headEl.addEventListener("click", () => setTimeout(syncLayUI, 20));

      const toMiniPt = (e) => {
        const d = mDraft || getSyncedDraft();
        const r = mCv.getBoundingClientRect();
        const px = Math.round(((e.clientX - r.left) - mGeom.ox) / Math.max(0.0001, mGeom.sc));
        const py = Math.round(((e.clientY - r.top) - mGeom.oy) / Math.max(0.0001, mGeom.sc));
        return [Math.max(0, Math.min(d.width, px)), Math.max(0, Math.min(d.height, py))];
      };

      mCv.onpointerdown = (e) => {
        if (e.button !== 0) return;
        e.stopPropagation();
        mDraft = getSyncedDraft();
        const [cx, cy] = toMiniPt(e);
        const tol = Math.max(12, Math.round(12 / Math.max(0.08, mGeom.sc)));
        const sel = mDraft.items.find((x) => x.id === mSelId);
        if (sel) {
          const [x1, y1, x2, y2] = sel.bbox;
          const hc = [["nw", x1, y1], ["ne", x2, y1], ["sw", x1, y2], ["se", x2, y2]].find(([, hx, hy]) => Math.abs(cx - hx) <= tol && Math.abs(cy - hy) <= tol);
          if (hc) { mDrag = { m: "rs", c: hc[0], it: sel, o: [...sel.bbox] }; mCv.setPointerCapture(e.pointerId); return; }
        }
        for (let i = mDraft.items.length - 1; i >= 0; i--) {
          const it = mDraft.items[i], [x1, y1, x2, y2] = it.bbox;
          if (cx >= x1 && cx <= x2 && cy >= y1 && cy <= y2) {
            mSelId = it.id;
            mDrag = { m: "mv", it, sx: cx, sy: cy, o: [...it.bbox] };
            mCv.setPointerCapture(e.pointerId);
            drawMini();
            return;
          }
        }
        const nb = { id: "box_" + Math.random().toString(36).slice(2, 10), label: "object", caption: "", text: "", bbox: [cx, cy, cx + 1, cy + 1], z_index: mDraft.items.length };
        mDraft.items.push(nb);
        mSelId = nb.id;
        mDrag = { m: "cr", it: nb, sx: cx, sy: cy };
        mCv.setPointerCapture(e.pointerId);
        drawMini();
      };

      mCv.onpointermove = (e) => {
        if (!mDrag || !mDraft) return;
        e.stopPropagation();
        const [cx, cy] = toMiniPt(e);
        if (mDrag.m === "cr") {
          mDrag.it.bbox = [Math.min(mDrag.sx, cx), Math.min(mDrag.sy, cy), Math.max(mDrag.sx + 2, cx), Math.max(mDrag.sy + 2, cy)];
        } else if (mDrag.m === "mv") {
          let dx = cx - mDrag.sx, dy = cy - mDrag.sy, [x1, y1, x2, y2] = mDrag.o;
          dx = Math.max(-x1, Math.min(mDraft.width - x2, dx));
          dy = Math.max(-y1, Math.min(mDraft.height - y2, dy));
          mDrag.it.bbox = [x1 + dx, y1 + dy, x2 + dx, y2 + dy];
        } else if (mDrag.m === "rs") {
          let [x1, y1, x2, y2] = mDrag.o;
          if (mDrag.c.includes("w")) x1 = Math.min(x2 - 4, cx);
          if (mDrag.c.includes("e")) x2 = Math.max(x1 + 4, cx);
          if (mDrag.c.includes("n")) y1 = Math.min(y2 - 4, cy);
          if (mDrag.c.includes("s")) y2 = Math.max(y1 + 4, cy);
          mDrag.it.bbox = [x1, y1, x2, y2];
        }
        drawMini();
      };

      mCv.onpointerup = (e) => {
        if (!mDrag || !mDraft) return;
        e.stopPropagation();
        if (mDrag.m === "cr") {
          const [x1, y1, x2, y2] = mDrag.it.bbox;
          if (x2 - x1 < 4 || y2 - y1 < 4) { mDraft.items.pop(); mSelId = mDraft.items[0]?.id || null; }
        }
        mDrag = null;
        const hasItems = mDraft.items.length > 0;
        const togEl = wrap.querySelector(".aio-tog");
        if (hasItems && togEl && !togEl.classList.contains("on")) togEl.classList.add("on");
        writeState(node, { layoutDraft: hasItems ? mDraft : null, layoutOn: hasItems ? true : readState(node).layoutOn });
        mDraft = null;
        syncLayUI();
      };

      clrLayBtn.onclick = (e) => {
        e.stopPropagation();
        mDraft = null;
        mSelId = null;
        writeState(node, { layoutDraft: null });
        syncLayUI();
      };

      openLayBtn.onclick = (e) => {
        e.stopPropagation();
        wrap.querySelector(".aio-acc-body")?.classList.remove("open");
        const draft = getSyncedDraft();
        const bgImg = node._aioRefPrev?.querySelector("img") || null;
        openAioLayoutModal(draft, bgImg, (resDraft) => {
const hasItems = resDraft.items.length > 0;
const togEl = wrap.querySelector(".aio-tog");
if (hasItems && togEl && !togEl.classList.contains("on")) togEl.classList.add("on");
writeState(node, {
layoutDraft: hasItems ? resDraft : null,
layoutOn: hasItems ? true : readState(node).layoutOn,
prompt: resDraft.summary_caption,
});
if (node._aioPromptEl) node._aioPromptEl.value = resDraft.summary_caption;
syncLayUI();
}, readState(node).lang, readState(node).layoutBg !== false);
};
return wrap;
})(),
(() => {
const cInfo = el("div", "aio-lbl", "Y:25° P:15° D:1.0x R:0°");
const distRow = el("div", "aio-row");
distRow.style.gap = "6px";
const distLbl = el("span", "aio-lbl", "DIST");
distLbl.style.cssText = "flex:none;width:30px;";
const distSl = document.createElement("input");
distSl.type = "range"; distSl.min = "0.25"; distSl.max = "3.0"; distSl.step = "0.05";
distSl.value = String(st.cam3dDist ?? 1.0);
distSl.style.cssText = "flex:1;accent-color:var(--aio-acc);margin:0;cursor:pointer;";
distRow.append(distLbl, distSl);
const rollRow = el("div", "aio-row");
rollRow.style.gap = "6px";
const rollLbl = el("span", "aio-lbl", "ROLL");
rollLbl.style.cssText = "flex:none;width:30px;";
const rollSl = document.createElement("input");
rollSl.type = "range"; rollSl.min = "-35"; rollSl.max = "35"; rollSl.step = "1";
rollSl.value = String(st.cam3dRoll ?? 0);
rollSl.style.cssText = "flex:1;accent-color:var(--aio-acc);margin:0;cursor:pointer;";
rollRow.append(rollLbl, rollSl);
const miniBox = el("div");
miniBox.style.cssText = "width:100%;height:128px;background:radial-gradient(circle at 50% 42%, #171a24 0%, #090a0f 100%);border:1px solid var(--aio-brd);border-radius:6px;overflow:hidden;position:relative;";
const cCv = el("canvas", "aio-cam3d-cv");
cCv.style.cssText = "width:100%;height:100%;display:block;cursor:grab;";
cCv.oncontextmenu = (e) => { e.preventDefault(); e.stopPropagation(); };
miniBox.appendChild(cCv);
const btnRow = el("div", "aio-row");
btnRow.style.gap = "5px";
const rstCamBtn = el("button", "aio-btn", "↺");
rstCamBtn.title = "Сбросить ракурс (0° / 0° / 1.0x)";
rstCamBtn.style.cssText = "padding:5px 9px;flex:none;";
const expCamBtn = el("button", "aio-btn primary", "⛶ Развернуть");
expCamBtn.style.cssText = "flex:1;padding:5px 8px;";
btnRow.append(rstCamBtn, expCamBtn);
const wrap = makeAccordion(node, "cam3d", !!st.cam3dOn, (v) => writeState(node, { cam3dOn: v }), [cInfo, distRow, rollRow, miniBox, btnRow], "tip_cam3d");
const headEl = wrap.querySelector(".aio-acc-head");
const headSpan = headEl?.querySelector("span");
const drawMini3D = () => {
const cur = readState(node);
const r = cCv.getBoundingClientRect();
const W = Math.max(160, Math.round(r.width || 220));
const H = Math.max(110, Math.round(r.height || 128));
if (cCv.width !== W || cCv.height !== H) { cCv.width = W; cCv.height = H; }
const ctx = cCv.getContext("2d");
ctx.clearRect(0, 0, W, H);
const yawDeg = Number(cur.cam3dYaw ?? 25), pitchDeg = Number(cur.cam3dPitch ?? 15);
const distVal = Math.max(0.25, Math.min(3.0, Number(cur.cam3dDist ?? 1.0))), rollDeg = Number(cur.cam3dRoll ?? 0);
const yaw = (yawDeg * Math.PI) / 180, pitch = (pitchDeg * Math.PI) / 180, roll = (rollDeg * Math.PI) / 180;
const proj = (x, y, z) => {
const zn = -z;
const x1 = x * Math.cos(yaw) - zn * Math.sin(yaw), z1 = x * Math.sin(yaw) + zn * Math.cos(yaw);
const y2 = y * Math.cos(pitch) + z1 * Math.sin(pitch), z2 = -y * Math.sin(pitch) + z1 * Math.cos(pitch);
const xr = x1 * Math.cos(roll) - y2 * Math.sin(roll), yr = x1 * Math.sin(roll) + y2 * Math.cos(roll);
const sc = (Math.min(W, H) * 0.9) / Math.max(0.55, 4.3 * distVal + z2);
return { sx: W * 0.5 + xr * sc, sy: H * 0.46 - yr * sc };
};
    const ln = (p1, p2, col, lw = 1) => {
      const a = proj(p1[0], p1[1], p1[2]), b = proj(p2[0], p2[1], p2[2]);
      ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.stroke();
    };
    const lbl = (p3, txt, col) => {
      const p = proj(p3[0], p3[1], p3[2]);
      ctx.fillStyle = col; ctx.font = "bold 9px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(txt, p.sx, p.sy);
    };
    const g = 1.8, fY = -0.75, cY = 0.75;
    for (let k = -g; k <= g + 0.01; k += 0.6) {
      ln([k, fY, -g], [k, fY, g], "rgba(255,255,255,0.2)", 1);
      ln([-g, fY, k], [g, fY, k], "rgba(255,255,255,0.2)", 1);
    }
    const s = 1.0, pts = [[-s, fY, -s], [s, fY, -s], [s, fY, s], [-s, fY, s], [-s, cY, -s], [s, cY, -s], [s, cY, s], [-s, cY, s]];
    const edges = [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]];
    edges.forEach(([i,j]) => ln(pts[i], pts[j], "rgba(255,255,255,0.24)", 1));
    ln([-s, fY, s], [s, fY, s], "#38bdf8bb", 1.6); ln([-s, cY, s], [s, cY, s], "#38bdf8bb", 1.6);
    ln([0, fY, 0], [0, fY, 1.95], "#38bdf8", 2);
    lbl([0, fY, 2.2], "FRONT", "#38bdf8"); lbl([0, fY, -2.1], "BACK", "rgba(255,255,255,0.5)");
    lbl([-2.1, fY, 0], "L", "#4ade80"); lbl([2.1, fY, 0], "R", "#fb923c");
    };
    const syncCamUI = () => {
      const cur = readState(node);
      const y = Math.round(cur.cam3dYaw ?? 25), p = Math.round(cur.cam3dPitch ?? 15), d = Number(cur.cam3dDist ?? 1.0).toFixed(2), r = Math.round(cur.cam3dRoll ?? 0);
      const baseTitle = "3D Camera";
      if (headSpan) headSpan.textContent = (cur.cam3dOn ? `${baseTitle} (${y}°/${p}°)` : baseTitle) + " ▾";
      cInfo.textContent = `Y:${y}° P:${p}° D:${d}x R:${r}°`;
      distSl.value = String(cur.cam3dDist ?? 1.0);
      rollSl.value = String(cur.cam3dRoll ?? 0);
      rstCamBtn.title = cur.lang === "en" ? "Reset angle (0° / 0° / 1.0x)" : (cur.lang === "zh" ? "重置视角 (0° / 0° / 1.0x)" : "Сбросить ракурс (0° / 0° / 1.0x)");
      expCamBtn.textContent = cur.lang === "en" ? "⛶ Expand" : (cur.lang === "zh" ? "⛶ 展开" : "⛶ Развернуть");
      requestAnimationFrame(drawMini3D);
    };
    distSl.oninput = () => {
      const nd = Number(distSl.value);
      const togEl = wrap.querySelector(".aio-tog");
      if (togEl && !togEl.classList.contains("on")) togEl.classList.add("on");
      writeState(node, { cam3dOn: true, cam3dDist: nd });
      syncCamUI();
    };
    rollSl.oninput = () => {
      const nr = Number(rollSl.value);
      const togEl = wrap.querySelector(".aio-tog");
      if (togEl && !togEl.classList.contains("on")) togEl.classList.add("on");
      writeState(node, { cam3dOn: true, cam3dRoll: nr });
      syncCamUI();
    };
    syncCamUI();
    if (!node._aioI18nNodes) node._aioI18nNodes = [];
    node._aioI18nNodes.push(syncCamUI);
    if (headEl) headEl.addEventListener("click", () => setTimeout(syncCamUI, 20));
let cDrag = null;
cCv.onpointerdown = (e) => {
if (e.button !== 0 && e.button !== 1 && e.button !== 2) return;
e.preventDefault(); e.stopPropagation();
const cur = readState(node);
const isTilt = e.button === 1 || e.button === 2 || e.shiftKey;
cDrag = { tilt: isTilt, moved: false, x: e.clientX, y: e.clientY, yaw: Number(cur.cam3dYaw ?? 25), pitch: Number(cur.cam3dPitch ?? 15), roll: Number(cur.cam3dRoll ?? 0) };
cCv.style.cursor = isTilt ? "ew-resize" : "grabbing";
cCv.setPointerCapture(e.pointerId);
};
cCv.onpointermove = (e) => {
if (!cDrag) return;
e.stopPropagation();
const dx = e.clientX - cDrag.x, dy = e.clientY - cDrag.y;
if (Math.abs(dx) > 2 || Math.abs(dy) > 2) cDrag.moved = true;
const togEl = wrap.querySelector(".aio-tog");
if (togEl && !togEl.classList.contains("on")) togEl.classList.add("on");
if (cDrag.tilt) {
writeState(node, { cam3dOn: true, cam3dRoll: Math.max(-35, Math.min(35, Math.round(cDrag.roll + dx * 0.35))) });
} else {
let ny = Math.round(cDrag.yaw + dx * 0.6);
while (ny > 180) ny -= 360;
while (ny < -180) ny += 360;
writeState(node, { cam3dOn: true, cam3dYaw: ny, cam3dPitch: Math.max(-90, Math.min(90, Math.round(cDrag.pitch + dy * 0.45))) });
}
syncCamUI();
};
cCv.onpointerup = (e) => {
if (!cDrag) return;
e.stopPropagation();
if (cDrag.tilt && !cDrag.moved) writeState(node, { cam3dRoll: 0 });
cDrag = null; cCv.style.cursor = "grab"; syncCamUI();
};
cCv.onwheel = (e) => {
e.preventDefault(); e.stopPropagation();
const cur = readState(node);
const cd = Number(cur.cam3dDist ?? 1.0);
const step = cd < 1.0 ? 0.05 : 0.12;
const nd = Math.max(0.25, Math.min(3.0, Number((cd + (e.deltaY > 0 ? step : -step)).toFixed(2))));
const togEl = wrap.querySelector(".aio-tog");
if (togEl && !togEl.classList.contains("on")) togEl.classList.add("on");
writeState(node, { cam3dOn: true, cam3dDist: nd });
syncCamUI();
};
rstCamBtn.onclick = (e) => {
e.stopPropagation();
writeState(node, { cam3dYaw: 0, cam3dPitch: 0, cam3dDist: 1.0, cam3dRoll: 0 });
syncCamUI();
};
expCamBtn.onclick = (e) => {
e.stopPropagation();
wrap.querySelector(".aio-acc-body")?.classList.remove("open");
openAioCam3DModal(node, () => {
const togEl = wrap.querySelector(".aio-tog");
if (readState(node).cam3dOn && togEl && !togEl.classList.contains("on")) togEl.classList.add("on");
syncCamUI();
});
};
return wrap;
})()
);
col.appendChild(gAcc);

  const clrBox = el("div", "aio-row");
  clrBox.style.justifyContent = "space-between";
  const clrLeft = el("div", "aio-row");
  clrLeft.style.gap = "4px";
  clrLeft.append(bindText(node, el("span", "aio-lbl"), "clearCache"), makeInfoBtn(node, "tip_cache"));
  clrBox.appendChild(clrLeft);
  const vWrap = el("div", "aio-row");
  vWrap.append(el("span", null, "VRAM"), makeToggle(st.clearVram, (v) => writeState(node, { clearVram: v })));
  const rWrap = el("div", "aio-row");
  rWrap.append(el("span", null, "RAM"), makeToggle(st.clearRam, (v) => writeState(node, { clearRam: v })));
  clrBox.append(vWrap, rWrap);
  col.appendChild(clrBox);

  const mon = el("div", "aio-mon");
  const mTitle = el("div", "aio-mtitle");
  const mDot = el("span", "aio-mdot");
  const mName = el("span", null, "CONNECTING...");
  mTitle.append(mDot, mName);
  mon.appendChild(mTitle);

  const mEls = {};
  new Array("vram", "ram", "gpu", "cpu").forEach((k) => {
    const r = el("div", "aio-mrow");
    const lb = el("span", null, k.toUpperCase());
    lb.style.width = "32px"; lb.style.color = "#8a8a8a";
    const bar = el("div", "aio-mbar");
    const fill = el("i");
    const pk = el("span", "aio-mpk");
    bar.append(fill, pk);
    const val = el("span", "aio-mval", "—");
    r.append(lb, bar, val);
    mon.appendChild(r);
    mEls[k] = { fill, pk, val };
  });

  const strip = el("div", "aio-mstrip");
  const sTemp = el("span"); sTemp.append("TEMP ", el("b", null, "—"));
  const sPwr = el("span"); sPwr.append("PWR ", el("b", null, "—"));
  const sPeak = el("span"); sPeak.append("PEAK ", el("b", null, "—"));
  strip.append(sTemp, sPwr, sPeak);
  mon.appendChild(strip);

  const acts = el("div", "aio-macts");
  const bFree = bindText(node, el("button", "aio-mbtn"), "freeVram");
  const bRam = bindText(node, el("button", "aio-mbtn"), "freeRam");
  const bRst = bindText(node, el("button", "aio-mbtn"), "resetPeak");
  acts.append(bFree, bRam, bRst);
  mon.appendChild(acts);
  col.appendChild(mon);

  const flashBtn = (btn, txt) => {
    const old = btn.textContent;
    btn.classList.add("ok"); btn.textContent = txt;
    setTimeout(() => { btn.classList.remove("ok"); btn.textContent = old; }, 800);
  };
  bFree.onclick = async () => { const r = await SMP.freeMemory({ unloadOnly: false }); flashBtn(bFree, r.ok ? "Done" : "Err"); };
  bRam.onclick = async () => {
    try {
      await SMP.freeMemory({ unloadOnly: false });
      const res = await api.fetchApi("/aio_studio/api/free_ram", { method: "POST" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        if (data.error) aioNotify(node, data.error, "warn");
        flashBtn(bRam, "Busy");
        return;
      }
      flashBtn(bRam, "Done");
    } catch {
      flashBtn(bRam, "Err");
    }
  };

  bRst.onclick = () => { SMP.resetPeak(SMP.readState(node)); flashBtn(bRst, "Reset"); };

  node._smpRepaint = () => {
    const smpSt = SMP.readState(node);
    const sample = SMP.lastSample();
    const peak = SMP.peakFor(smpSt, sample);
    const dev = SMP.pickDevice(smpSt, sample);
    mTitle.classList.toggle("is-run", SMP.isRunning());
    mName.textContent = SMP.deviceLabel(dev) || (sample ? "SYSTEM" : "CONNECTING...");
    const rows = SMP.barRows(node, smpSt, sample);
    rows.forEach((r) => {
      const e = mEls[r.key];
      if (!e) return;
      e.fill.style.width = (r.pct ?? 0) + "%";
      e.fill.style.background = SMP.barColor(r.pct, smpSt.accent, true);
      e.val.textContent = r.main + r.tail;
      if (r.key === "vram") {
        const showPk = peak && peak.pct > 0;
        e.pk.style.display = showPk ? "block" : "none";
        if (showPk) e.pk.style.left = Math.min(99, peak.pct) + "%";
      }
    });
    const sc = SMP.scalarItems(smpSt, sample, peak);
    sc.forEach((it) => {
      const target = it.key === "temp" ? sTemp : it.key === "power" ? sPwr : sPeak;
      const b = target.querySelector("b");
      b.textContent = it.text;
      b.classList.toggle("hot", !!it.hot);
    });
    if (node._aioTimerTick) node._aioTimerTick();
  };
  SMP.addNode(node);

  const refBox = el("div", "aio-sec");
  refBox.style.padding = "6px";
  refBox.style.display = "grid";
  refBox.style.gridTemplateColumns = "1fr 102px";
  refBox.style.gap = "6px";
  refBox.style.flex = "none";
  refBox.style.height = "98px";
  refBox.style.minHeight = "0";
  refBox.style.alignItems = "stretch";

  const refPrev = el("div", "aio-prev");
  node._aioRefPrev = refPrev;
  refPrev.style.minHeight = "64px";
  refPrev.style.height = "100%";
  refPrev.style.cursor = "pointer";
  refPrev.style.padding = "4px";
  refPrev.style.textAlign = "center";
  refPrev.style.fontSize = "10.5px";

  const refCtrlCol = el("div");
  refCtrlCol.style.display = "flex";
  refCtrlCol.style.flexDirection = "column";
  refCtrlCol.style.justifyContent = "space-between";
  refCtrlCol.style.gap = "4px";
  refCtrlCol.style.minHeight = "0";

  const refHead = bindText(node, el("div", "aio-lbl"), "refTitle");
  refHead.style.justifyContent = "center";

  const topMiniRow = el("div", "aio-row");
  topMiniRow.style.gap = "4px";

  const refPickBtn = el("button", "aio-btn", "📁");
  refPickBtn.style.flex = "1";
  refPickBtn.style.padding = "3px 4px";
  refPickBtn.style.fontSize = "11px";

  const refClrBtn = el("button", "aio-btn", "✕");
  refClrBtn.style.padding = "3px 7px";
  refClrBtn.style.fontSize = "10.5px";

  topMiniRow.append(refPickBtn, refClrBtn);

  const refDescBtn = bindText(node, el("button", "aio-hist-btn"), "refDesc");
  refDescBtn.style.padding = "4px 6px";
  refDescBtn.style.fontSize = "10.5px";
  refDescBtn.style.fontWeight = "600";
  refDescBtn.style.width = "100%";
  refCtrlCol.append(refHead, topMiniRow, refDescBtn);
  const fileInp = document.createElement("input");
  fileInp.type = "file";
  fileInp.accept = "image/*";
  fileInp.style.display = "none";
  const renderRefPreview = (info) => {
    if (info && info.filename) {
      showImgIn(refPrev, imgUrl(info));
    } else {
      refPrev.innerHTML = "";
      refPrev.textContent = tr(readState(node), "refDrop");
    }
  };
  renderRefPreview(st.refImage);
  if (!node._aioI18nNodes) node._aioI18nNodes = [];
  node._aioI18nNodes.push(() => {
    if (!readState(node).refImage) renderRefPreview(null);
  });
  const uploadRefFile = async (file) => {
    if (!file) return;
    refPrev.innerHTML = "<span class='aio-spin'>⏳</span> ...";
    try {
      const fd = new FormData();
      fd.append("image", file);
      fd.append("overwrite", "true");
      const resp = await api.fetchApi("/upload/image", { method: "POST", body: fd });
      const data = await resp.json();
      if (!data.name) throw new Error("Upload error");
      const info = { filename: data.name, subfolder: data.subfolder || "", type: data.type || "input" };
      writeState(node, { refImage: info });
      renderRefPreview(info);
    } catch (e) {
      renderRefPreview(readState(node).refImage);
      aioNotify(node, "Error: " + e.message, "error");
    }
  };
  fileInp.onchange = () => {
    if (fileInp.files?.[0]) uploadRefFile(fileInp.files[0]);
    fileInp.value = "";
  };
  refPickBtn.onclick = () => fileInp.click();
  refPrev.onclick = () => fileInp.click();
  refClrBtn.onclick = (e) => {
    e.stopPropagation();
    writeState(node, { refImage: null });
    renderRefPreview(null);
  };
  refDescBtn.onclick = async (e) => {
    e.stopPropagation();
    const curState = readState(node);
    if (!curState.refImage || !curState.refImage.filename) {
      aioNotify(node, tr(curState, "noPhoto"), "warn");
      return;
    }
    if (node._aioPromptEl) {
      writeState(node, { prompt: node._aioPromptEl.value });
    }
    const prevTxt = refDescBtn.textContent;
    refDescBtn.innerHTML = "<span class='aio-spin'>⏳</span>";
    refDescBtn.disabled = true;
    try {
      const r = await api.fetchApi("/aio_studio/api/llm_enhance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ state: readState(node), use_ref: true }),
      });
      const res = await r.json();
      if (!res.ok) throw new Error(res.error || "Vision LLM error");
      if (res.prompt) {
        writeState(node, { prompt: res.prompt });
        if (node._aioPromptEl) node._aioPromptEl.value = res.prompt;
      }
    } catch (err) {
      aioNotify(node, "Vision LLM: " + err.message, "error");
    } finally {
      refDescBtn.textContent = prevTxt;
      refDescBtn.disabled = false;
    }
  };
  refPrev.ondragover = (e) => {
    e.preventDefault();
    refPrev.style.borderColor = "var(--aio-acc)";
  };
  refPrev.ondragleave = () => {
    refPrev.style.borderColor = "";
  };
  refPrev.ondrop = (e) => {
    e.preventDefault();
    refPrev.style.borderColor = "";
    const f = e.dataTransfer?.files?.[0];
    if (f) uploadRefFile(f);
  };
  refBox.append(refPrev, refCtrlCol, fileInp);
  const gMonRef = el("div", "aio-grp");
  gMonRef.style.gap = "6px";
  gMonRef.append(mon, refBox);
  col.appendChild(gMonRef);
  return col;
}
function openAioLayoutModal(draft, bgImg, onSave, lang, initBg = true) {
  const L = ({
    en: { imp: "📥 Import", exp: "📤 Export", clr: "🗑 Clear", ok: "✓ Apply", scene: "Scene", sPh: "Overall scene description...", bg: "BG", clamp: "Clamp", num: "#", fill: "Fill", capPh: "Object description...", txtPh: "Text content...", paste: "Paste layout JSON:", copied: "JSON copied.", err: "Error: " },
    zh: { imp: "📥 导入", exp: "📤 导出", clr: "🗑 清空", ok: "✓ 应用", scene: "场景", sPh: "整体场景描述...", bg: "背景", clamp: "边界", num: "编号", fill: "填充", capPh: "物体描述...", txtPh: "文字内容...", paste: "粘贴布局 JSON:", copied: "JSON 已复制。", err: "错误: " },
  })[lang] || { imp: "📥 Импорт", exp: "📤 Экспорт", clr: "🗑 Очистить", ok: "✓ Применить", scene: "Сцена", sPh: "Общее описание сцены...", bg: "Фон", clamp: "Границы", num: "№", fill: "Заливка", capPh: "Описание объекта...", txtPh: "Текст надписи...", paste: "Вставьте JSON разметки:", copied: "JSON скопирован.", err: "Ошибка: " };
  const COLS = { object: { s: "#38bdf8", f: "rgba(56,189,248,0.18)" }, character: { s: "#f66744", f: "rgba(246,103,68,0.18)" }, text: { s: "#4ade80", f: "rgba(74,222,128,0.18)" } };
  const uid = () => "box_" + Math.random().toString(36).slice(2, 10);
  let selId = draft.items[0]?.id || null, undo = [], redo = [], geom = { ox: 0, oy: 0, sc: 1 }, drag = null, warn = "";
  const opts = { bg: !!initBg, clamp: true, num: true, fill: true };
  const pushH = () => { undo.push(JSON.stringify(draft)); if (undo.length > 40) undo.shift(); redo = []; };

  const bg = el("div", "aio-le-bg"), modal = el("div", "aio-le-modal"), hdr = el("div", "aio-le-hdr");
  hdr.innerHTML = `<strong style="font-size:13px;">MOSS Layout Editor (${draft.width}×${draft.height})</strong>
    <div style="display:flex;gap:6px;flex-wrap:wrap;">
      <button class="aio-le-btn" data-a="undo">↶</button><button class="aio-le-btn" data-a="redo">↷</button>
      <button class="aio-le-btn" data-a="imp">${L.imp}</button><button class="aio-le-btn" data-a="exp">${L.exp}</button>
      <button class="aio-le-btn dng" data-a="clr">${L.clr}</button>
      <button class="aio-le-btn acc" data-a="ok">${L.ok}</button><button class="aio-le-btn" data-a="x">✕</button>
    </div>`;
  const body = el("div", "aio-le-body"), stage = el("div", "aio-le-stage"), cv = document.createElement("canvas"), side = el("div", "aio-le-side");
  stage.appendChild(cv); body.append(stage, side); modal.append(hdr, body); bg.appendChild(modal); document.body.appendChild(bg);

  const redraw = () => {
    const r = cv.getBoundingClientRect(), W = Math.max(200, Math.round(r.width || 600)), H = Math.max(200, Math.round(r.height || 500));
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const ctx = cv.getContext("2d"); ctx.clearRect(0, 0, W, H);
    const sc = Math.min((W - 24) / draft.width, (H - 24) / draft.height), rw = draft.width * sc, rh = draft.height * sc, ox = (W - rw) * 0.5, oy = (H - rh) * 0.5;
    geom = { ox, oy, sc };
    ctx.fillStyle = "#161922"; ctx.fillRect(ox, oy, rw, rh);
    if (bgImg && opts.bg) ctx.drawImage(bgImg, ox, oy, rw, rh);
    ctx.strokeStyle = "rgba(255,255,255,0.28)"; ctx.strokeRect(ox, oy, rw, rh);
    draft.items.forEach((it, idx) => {
      const [x1, y1, x2, y2] = it.bbox, sx = ox + x1 * sc, sy = oy + y1 * sc, sw = (x2 - x1) * sc, sh = (y2 - y1) * sc, c = COLS[it.label] || COLS.object, isS = it.id === selId;
      if (opts.fill) { ctx.fillStyle = c.f; ctx.fillRect(sx, sy, sw, sh); }
      ctx.strokeStyle = isS ? "#fff" : c.s; ctx.lineWidth = isS ? 2.2 : 1.4; ctx.strokeRect(sx, sy, sw, sh);
      if (opts.num) { ctx.font = "bold 11px sans-serif"; ctx.fillStyle = "rgba(10,12,18,0.85)"; ctx.fillRect(sx, sy >= 16 ? sy - 15 : sy + 2, 24, 14); ctx.fillStyle = c.s; ctx.fillText("#" + (idx + 1), sx + 4, (sy >= 16 ? sy - 15 : sy + 2) + 11); }
      if (isS) { ctx.fillStyle = "#fff"; ctx.strokeStyle = "#f66744"; new Array([sx, sy], [sx + sw, sy], [sx, sy + sh], [sx + sw, sy + sh]).forEach(([hx, hy]) => { ctx.fillRect(hx - 3, hy - 3, 6, 6); ctx.strokeRect(hx - 3, hy - 3, 6, 6); }); }
    });
  };

  const renderSide = () => {
    side.innerHTML = "";
    if (warn) { const wb = el("div", "aio-le-warn", warn); side.appendChild(wb); }
    const gCard = el("div", "aio-le-card");
    gCard.innerHTML = `<div style="font-size:11px;font-weight:600;color:#a1a1aa;">${L.scene} (${draft.width}×${draft.height})</div>
      <textarea class="aio-le-ta" rows="2" placeholder="${L.sPh}">${draft.summary_caption}</textarea>
      <div style="display:flex;gap:8px;font-size:11px;">
        <label><input type="checkbox" data-o="bg" ${opts.bg ? "checked" : ""}/> ${L.bg}</label>
        <label><input type="checkbox" data-o="clamp" ${opts.clamp ? "checked" : ""}/> ${L.clamp}</label>
        <label><input type="checkbox" data-o="num" ${opts.num ? "checked" : ""}/> ${L.num}</label>
        <label><input type="checkbox" data-o="fill" ${opts.fill ? "checked" : ""}/> ${L.fill}</label>
      </div>`;
    gCard.querySelector("textarea").oninput = (e) => { draft.summary_caption = e.target.value; };
    gCard.querySelectorAll("[data-o]").forEach((cb) => { cb.onchange = () => { opts[cb.dataset.o] = cb.checked; redraw(); }; });
    side.appendChild(gCard);

    draft.items.forEach((it, idx) => {
      const c = el("div", "aio-le-card" + (it.id === selId ? " active" : ""));
      const [x1, y1, x2, y2] = it.bbox;
      c.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;">
          <strong style="font-size:11px;">#${idx + 1} (${x2 - x1}×${y2 - y1})</strong>
          <div style="display:flex;gap:3px;">
            <button class="aio-le-btn" data-mv="-1">↑</button><button class="aio-le-btn" data-mv="1">↓</button>
            <button class="aio-le-btn" data-dup="1">⧉</button><button class="aio-le-btn dng" data-del="1">✕</button>
          </div>
        </div>
        <select class="aio-le-sel">
          <option value="object" ${it.label === "object" ? "selected" : ""}>object</option>
          <option value="character" ${it.label === "character" ? "selected" : ""}>character</option>
          <option value="text" ${it.label === "text" ? "selected" : ""}>text</option>
        </select>
        <input class="aio-le-inp" data-cap="1" placeholder="${L.capPh}" value="${it.caption.replace(/"/g, "&quot;")}" />
        ${it.label === "text" ? `<input class="aio-le-inp" data-txt="1" placeholder="${L.txtPh}" value="${it.text.replace(/"/g, "&quot;")}" />` : ""}`;
      c.onclick = (e) => { if (["INPUT", "SELECT", "BUTTON"].includes(e.target.tagName)) return; selId = it.id; redraw(); renderSide(); };
      c.querySelector("select").onchange = (e) => { pushH(); it.label = e.target.value; if (it.label !== "text") it.text = ""; redraw(); renderSide(); };
      c.querySelector("[data-cap]").oninput = (e) => { it.caption = e.target.value; };
      const ti = c.querySelector("[data-txt]"); if (ti) ti.oninput = (e) => { it.text = e.target.value; };
      c.querySelectorAll("[data-mv]").forEach((b) => { b.onclick = () => { const ni = idx + Number(b.dataset.mv); if (ni < 0 || ni >= draft.items.length) return; pushH(); const t = draft.items[idx]; draft.items[idx] = draft.items[ni]; draft.items[ni] = t; redraw(); renderSide(); }; });
      c.querySelector("[data-dup]").onclick = () => { pushH(); const cp = { ...it, id: uid(), bbox: [Math.min(draft.width - 20, x1 + 20), Math.min(draft.height - 20, y1 + 20), Math.min(draft.width, x2 + 20), Math.min(draft.height, y2 + 20)] }; draft.items.splice(idx + 1, 0, cp); selId = cp.id; redraw(); renderSide(); };
      c.querySelector("[data-del]").onclick = () => { pushH(); draft.items.splice(idx, 1); if (selId === it.id) selId = draft.items[0]?.id || null; redraw(); renderSide(); };
      side.appendChild(c);
    });
  };

  const toCv = (e) => {
    const r = cv.getBoundingClientRect(), px = Math.round(((e.clientX - r.left) - geom.ox) / Math.max(0.0001, geom.sc)), py = Math.round(((e.clientY - r.top) - geom.oy) / Math.max(0.0001, geom.sc));
    return opts.clamp ? [Math.max(0, Math.min(draft.width, px)), Math.max(0, Math.min(draft.height, py))] : [px, py];
  };
  cv.onpointerdown = (e) => {
    if (e.button !== 0) return; const [cx, cy] = toCv(e), tol = Math.max(8, Math.round(10 / Math.max(0.1, geom.sc))), sel = draft.items.find((x) => x.id === selId);
    if (sel) { const [x1, y1, x2, y2] = sel.bbox, hc = [["nw", x1, y1], ["ne", x2, y1], ["sw", x1, y2], ["se", x2, y2]].find(([, hx, hy]) => Math.abs(cx - hx) <= tol && Math.abs(cy - hy) <= tol); if (hc) { pushH(); drag = { m: "rs", c: hc[0], it: sel, o: [...sel.bbox] }; cv.setPointerCapture(e.pointerId); return; } }
    for (let i = draft.items.length - 1; i >= 0; i--) { const it = draft.items[i], [x1, y1, x2, y2] = it.bbox; if (cx >= x1 && cx <= x2 && cy >= y1 && cy <= y2) { selId = it.id; pushH(); drag = { m: "mv", it, sx: cx, sy: cy, o: [...it.bbox] }; cv.setPointerCapture(e.pointerId); redraw(); renderSide(); return; } }
    pushH(); const nb = { id: uid(), label: "object", caption: "", text: "", bbox: [cx, cy, cx + 1, cy + 1], z_index: draft.items.length }; draft.items.push(nb); selId = nb.id; drag = { m: "cr", it: nb, sx: cx, sy: cy }; cv.setPointerCapture(e.pointerId); redraw(); renderSide();
  };
  cv.onpointermove = (e) => {
    if (!drag) return; const [cx, cy] = toCv(e);
    if (drag.m === "cr") drag.it.bbox = [Math.min(drag.sx, cx), Math.min(drag.sy, cy), Math.max(drag.sx + 2, cx), Math.max(drag.sy + 2, cy)];
    else if (drag.m === "mv") { let dx = cx - drag.sx, dy = cy - drag.sy, [x1, y1, x2, y2] = drag.o; if (opts.clamp) { dx = Math.max(-x1, Math.min(draft.width - x2, dx)); dy = Math.max(-y1, Math.min(draft.height - y2, dy)); } drag.it.bbox = [x1 + dx, y1 + dy, x2 + dx, y2 + dy]; }
    else if (drag.m === "rs") { let [x1, y1, x2, y2] = drag.o; if (drag.c.includes("w")) x1 = Math.min(x2 - 4, cx); if (drag.c.includes("e")) x2 = Math.max(x1 + 4, cx); if (drag.c.includes("n")) y1 = Math.min(y2 - 4, cy); if (drag.c.includes("s")) y2 = Math.max(y1 + 4, cy); drag.it.bbox = [x1, y1, x2, y2]; }
    redraw();
  };
  cv.onpointerup = () => { if (drag?.m === "cr") { const [x1, y1, x2, y2] = drag.it.bbox; if (x2 - x1 < 4 || y2 - y1 < 4) { draft.items.pop(); selId = draft.items[0]?.id || null; } } drag = null; redraw(); renderSide(); };

  const close = () => { window.removeEventListener("keydown", onK); bg.remove(); };
  const onK = (e) => {
    if (["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); if (e.shiftKey && redo.length) { undo.push(JSON.stringify(draft)); draft = JSON.parse(redo.pop()); } else if (!e.shiftKey && undo.length) { redo.push(JSON.stringify(draft)); draft = JSON.parse(undo.pop()); } redraw(); renderSide(); }
    else if (e.key === "Delete" && selId) { e.preventDefault(); pushH(); draft.items = draft.items.filter((x) => x.id !== selId); selId = draft.items[0]?.id || null; redraw(); renderSide(); }
  };
  window.addEventListener("keydown", onK);

  hdr.querySelectorAll("[data-a]").forEach((b) => {
    b.onclick = () => {
      const a = b.dataset.a;
      if (a === "x") close();
      else if (a === "undo" && undo.length) { redo.push(JSON.stringify(draft)); draft = JSON.parse(undo.pop()); redraw(); renderSide(); }
      else if (a === "redo" && redo.length) { undo.push(JSON.stringify(draft)); draft = JSON.parse(redo.pop()); redraw(); renderSide(); }
      else if (a === "clr") { pushH(); draft.items = []; selId = null; redraw(); renderSide(); }
      else if (a === "exp") { navigator.clipboard?.writeText(JSON.stringify(draft, null, 2)); warn = L.copied; renderSide(); }
      else if (a === "imp") { const raw = prompt(L.paste); if (raw) { try { const p = JSON.parse(raw); pushH(); draft.items = Array.isArray(p.items) ? p.items : []; if (p.summary_caption) draft.summary_caption = p.summary_caption; selId = draft.items[0]?.id || null; warn = ""; redraw(); renderSide(); } catch (err) { warn = L.err + err.message; renderSide(); } } }
      else if (a === "ok") { draft.items.forEach((it, i) => { it.z_index = i; }); onSave(draft); close(); }
    };
  });
  renderSide(); setTimeout(redraw, 30);
}
function openAioCam3DModal(node, onSync) {
  const lang = readState(node).lang;
  const L = ({
    en: { rst: "↺ Reset (0°)", ok: "✓ Apply", yaw: "Azimuth (Yaw °)", pitch: "Elevation (Pitch °)", dist: "Distance (Dist x)", roll: "Horizon (Roll °)" },
    zh: { rst: "↺ 重置 (0°)", ok: "✓ 应用", yaw: "方位角 (Yaw °)", pitch: "俯仰角 (Pitch °)", dist: "距离 (Dist x)", roll: "地平线 (Roll °)" },
  })[lang] || { rst: "↺ Сброс (0°)", ok: "✓ Применить", yaw: "Азимут (Yaw °)", pitch: "Высота (Pitch °)", dist: "Дистанция (Dist x)", roll: "Горизонт (Roll °)" };
  const bg = el("div", "aio-le-bg"), modal = el("div", "aio-le-modal"), hdr = el("div", "aio-le-hdr");
  modal.style.width = "min(1080px, 94vw)"; modal.style.height = "min(740px, 90vh)";
  hdr.innerHTML = `<strong style="font-size:13px;">3D Camera Panorama Studio</strong>
    <div style="display:flex;gap:6px;">
      <button class="aio-le-btn" data-a="rst">${L.rst}</button>
      <button class="aio-le-btn acc" data-a="ok">${L.ok}</button>
    </div>`;
  const body = el("div", "aio-le-body"), stage = el("div", "aio-le-stage"), cv = document.createElement("canvas"), side = el("div", "aio-le-side");
  side.style.width = "310px";
  stage.appendChild(cv); body.append(stage, side); modal.append(hdr, body); bg.appendChild(modal); document.body.appendChild(bg);

  const mkSl = (lblTxt, min, max, step, prop) => {
    const box = el("div", "aio-le-card");
    const top = el("div", "aio-row"); top.style.justifyContent = "space-between";
    const valEl = el("strong", null, String(readState(node)[prop] ?? 0)); valEl.style.fontSize = "11px";
    top.append(el("span", null, lblTxt), valEl);
    const sl = document.createElement("input"); sl.type = "range"; sl.min = min; sl.max = max; sl.step = step; sl.value = readState(node)[prop] ?? 0; sl.style.accentColor = "#f66744";
    sl.oninput = () => { const v = Number(sl.value); valEl.textContent = String(v); writeState(node, { cam3dOn: true, [prop]: v }); drawFull3D(); };
    box.append(top, sl);
    return { box, sl, valEl };
  };
  const sYaw = mkSl(L.yaw, -180, 180, 1, "cam3dYaw");
  const sPitch = mkSl(L.pitch, -90, 90, 1, "cam3dPitch");
  const sDist = mkSl(L.dist, 0.25, 3.0, 0.05, "cam3dDist");
  const sRoll = mkSl(L.roll, -35, 35, 1, "cam3dRoll");
  side.append(sYaw.box, sPitch.box, sDist.box, sRoll.box);

  const drawFull3D = () => {
    const cur = readState(node);
    const r = cv.getBoundingClientRect(), W = Math.max(260, Math.round(r.width || 680)), H = Math.max(220, Math.round(r.height || 620));
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const ctx = cv.getContext("2d"); ctx.clearRect(0, 0, W, H);
    const yawDeg = Number(cur.cam3dYaw ?? 25), pitchDeg = Number(cur.cam3dPitch ?? 15);
    const distVal = Math.max(0.25, Math.min(3.0, Number(cur.cam3dDist ?? 1.0))), rollDeg = Number(cur.cam3dRoll ?? 0);
    const yaw = (yawDeg * Math.PI) / 180, pitch = (pitchDeg * Math.PI) / 180, roll = (rollDeg * Math.PI) / 180;
    const acc = cur.accentColor || "#f66744";

    const proj = (x, y, z) => {
      const zn = -z;
      const x1 = x * Math.cos(yaw) - zn * Math.sin(yaw), z1 = x * Math.sin(yaw) + zn * Math.cos(yaw);
      const y2 = y * Math.cos(pitch) + z1 * Math.sin(pitch), z2 = -y * Math.sin(pitch) + z1 * Math.cos(pitch);
      const xr = x1 * Math.cos(roll) - y2 * Math.sin(roll), yr = x1 * Math.sin(roll) + y2 * Math.cos(roll);
      const sc = (Math.min(W, H) * 0.92) / Math.max(0.55, 4.3 * distVal + z2);
      return { sx: W * 0.5 + xr * sc, sy: H * 0.46 - yr * sc };
    };
    const ln = (p1, p2, col, lw = 1) => {
      const a = proj(p1[0], p1[1], p1[2]), b = proj(p2[0], p2[1], p2[2]);
      ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.stroke();
    };
    const lbl = (p3, txt, col, f = "bold 11px sans-serif") => {
      const p = proj(p3[0], p3[1], p3[2]);
      ctx.fillStyle = col; ctx.font = f; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(txt, p.sx, p.sy);
    };
    const g = 2.0, fY = -0.8, cY = 0.8;
    for (let k = -g; k <= g + 0.01; k += 0.4) {
      const ax = Math.abs(k) < 0.01;
      ln([k, fY, -g], [k, fY, g], ax ? "rgba(255,255,255,0.45)" : "rgba(255,255,255,0.2)", ax ? 1.5 : 1);
      ln([-g, fY, k], [g, fY, k], ax ? "rgba(255,255,255,0.45)" : "rgba(255,255,255,0.2)", ax ? 1.5 : 1);
    }
    const s = 1.1, pts = [[-s, fY, -s], [s, fY, -s], [s, fY, s], [-s, fY, s], [-s, cY, -s], [s, cY, -s], [s, cY, s], [-s, cY, s]];
    [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]].forEach(([i,j]) => ln(pts[i], pts[j], "rgba(255,255,255,0.22)", 1.1));
    ln([-s, fY, s], [s, fY, s], "#38bdf8aa", 1.8); ln([-s, cY, s], [s, cY, s], "#38bdf8aa", 1.8);
    ln([0, fY, 0], [0, fY, 2.05], "#38bdf8", 2.2);
    lbl([0, fY, 2.28], "FRONT", "#38bdf8"); lbl([0, fY, -2.22], "BACK", "rgba(255,255,255,0.55)");
    lbl([-2.22, fY, 0], "LEFT", "#4ade80"); lbl([2.22, fY, 0], "RIGHT", "#fb923c");
    lbl([0, cY + 0.35, 0], "TOP", acc);
  };

  let drag = null;
  cv.onpointerdown = (e) => {
    if (e.button !== 0 && e.button !== 1) return;
    const cur = readState(node);
    drag = { btn: e.button, x: e.clientX, y: e.clientY, yaw: Number(cur.cam3dYaw ?? 25), pitch: Number(cur.cam3dPitch ?? 15), roll: Number(cur.cam3dRoll ?? 0) };
    cv.setPointerCapture(e.pointerId);
  };
  cv.onpointermove = (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (drag.btn === 1) {
      const nr = Math.max(-35, Math.min(35, Math.round(drag.roll + dx * 0.35)));
      sRoll.sl.value = nr; sRoll.valEl.textContent = String(nr); writeState(node, { cam3dOn: true, cam3dRoll: nr });
    } else {
      let ny = Math.round(drag.yaw + dx * 0.55); while (ny > 180) ny -= 360; while (ny < -180) ny += 360;
      const np = Math.max(-90, Math.min(90, Math.round(drag.pitch + dy * 0.4)));
      sYaw.sl.value = ny; sYaw.valEl.textContent = String(ny); sPitch.sl.value = np; sPitch.valEl.textContent = String(np);
      writeState(node, { cam3dOn: true, cam3dYaw: ny, cam3dPitch: np });
    }
    drawFull3D();
  };
  cv.onpointerup = () => { drag = null; };
  cv.onwheel = (e) => {
    e.preventDefault();
    const cd = Number(readState(node).cam3dDist ?? 1.0), nd = Math.max(0.25, Math.min(3.0, Number((cd + (e.deltaY > 0 ? 0.1 : -0.1)).toFixed(2))));
    sDist.sl.value = nd; sDist.valEl.textContent = String(nd); writeState(node, { cam3dOn: true, cam3dDist: nd }); drawFull3D();
  };

  hdr.querySelectorAll("[data-a]").forEach((b) => {
    b.onclick = () => {
      if (b.dataset.a === "rst") {
        writeState(node, { cam3dYaw: 0, cam3dPitch: 0, cam3dDist: 1.0, cam3dRoll: 0 });
        sYaw.sl.value = 0; sYaw.valEl.textContent = "0"; sPitch.sl.value = 0; sPitch.valEl.textContent = "0";
        sDist.sl.value = 1.0; sDist.valEl.textContent = "1"; sRoll.sl.value = 0; sRoll.valEl.textContent = "0";
        drawFull3D();
      } else { bg.remove(); onSync(); }
    };
  });
  setTimeout(drawFull3D, 30);
}

function buildCol3(node, st, lists) {
  const col = el("div", "aio-col");

  const pHead = el("div", "aio-lbl");
  pHead.style.position = "relative";
  const pLeft = el("div", "aio-row");
  pLeft.style.gap = "4px";
  pLeft.append(bindText(node, el("span"), "prompt"), makeInfoBtn(node, "tip_llm"));
  pHead.appendChild(pLeft);

  const llmBox = el("div", "aio-row");
  llmBox.style.gap = "4px";

  const llmCfgBtn = el("button", "aio-hist-btn", "⚙");
  const llmBody = el("div", "aio-acc-body");
  llmBody.style.top = "calc(100% + 4px)";
  llmBody.style.left = "0";
  llmBody.style.right = "0";
  llmBody.style.textTransform = "none";
  llmBody.style.letterSpacing = "normal";

  const llmSysInp = el("textarea", "aio-txt");
  llmSysInp.style.minHeight = "54px";
  llmSysInp.placeholder = "System Prompt...";
  llmSysInp.value = st.llmSystemPrompt || "";
  llmSysInp.onchange = () => writeState(node, { llmSystemPrompt: llmSysInp.value });

  llmBody.append(
    makeSliderRow(node, "step", 64, 1024, 32, st.llmMaxLen ?? 320, (v) => writeState(node, { llmMaxLen: v })),
    makeSliderRow(node, "temp", 0.1, 1.5, 0.05, st.llmTemp ?? 0.7, (v) => writeState(node, { llmTemp: v })),
    bindText(node, el("div", "aio-lbl"), "sysPrompt"),
    llmSysInp
  );

  llmCfgBtn.onclick = (e) => {
    e.stopPropagation();
    const wasOpen = llmBody.classList.contains("open");
    document.querySelectorAll(".aio-acc-body.open").forEach((elOpen) => elOpen.classList.remove("open"));
    llmBody.classList.toggle("open", !wasOpen);
  };
  llmBody.onclick = (e) => e.stopPropagation();
  const llmBtn = el("button", "aio-hist-btn", "✨ LLM");
  const txt = bindText(node, el("textarea", "aio-txt"), "promptPh", "placeholder");
  txt.value = st.prompt || "";
  txt.onchange = () => writeState(node, { prompt: txt.value });
  node._aioPromptEl = txt;

  llmBtn.onclick = async () => {
    writeState(node, { prompt: txt.value });
    if (!txt.value.trim()) {
      aioNotify(node, tr(readState(node), "promptPh"), "warn");
      return;
    }
    const prevTxt = llmBtn.textContent;
    llmBtn.innerHTML = "<span class='aio-spin'>⏳</span>";
    llmBtn.disabled = true;
    try {
      const r = await api.fetchApi("/aio_studio/api/llm_enhance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ state: readState(node) }),
      });
      const res = await r.json();
      if (!res.ok) throw new Error(res.error || "LLM error");
      if (res.prompt) {
        txt.value = res.prompt;
        writeState(node, { prompt: res.prompt });
      }
    } catch (e) {
      aioNotify(node, "LLM: " + e.message, "error");
    } finally {
      llmBtn.textContent = prevTxt;
      llmBtn.disabled = false;
    }
  };

  const styleBtn = el("button", "aio-hist-btn");
  const styleBody = el("div", "aio-acc-body");
  styleBody.style.top = "calc(100% + 4px)";
  styleBody.style.left = "0";
  styleBody.style.right = "0";
  styleBody.style.textTransform = "none";
  styleBody.style.letterSpacing = "normal";

  const styleKeys = [
    "iphone", "realism", "dramatic",
    "cyberpunk", "pixelart", "oilpaint",
    "pencil", "cinematic", "anime",
    "noir", "watercolor", "render3d",
    "cartoon", "steampunk", "retro",
    "pinup", "popart", "fantasy",
    "bw", "lowkey", "highkey",
    "macro", "fisheye", "comic",
    "tiltshift", "doubleexp", "polaroid",
    "studio", "clay", "graffiti",
    "neon", "artdeco", "renaissance",
    "poster", "gothic", "minimal",
    "ukiyoe", "embroidery", "darkfantasy",
    "vhs", "sticker", "blueprint"
  ];

  const styleGrid = el("div", "aio-grid3");
  const styleBtnEls = [];

  const refreshStyleUI = () => {
    const curSt = readState(node).promptStyle || "";
    styleBtn.textContent = curSt ? tr(readState(node), "st_" + curSt) : tr(readState(node), "stylesBtn");
    styleBtn.style.borderColor = curSt ? "var(--aio-acc)" : "";
    styleBtn.style.background = curSt ? "rgba(var(--aio-acc-rgb),.22)" : "";
    styleBtn.style.color = curSt ? "#fff" : "";
    styleBtnEls.forEach((b) => {
      const active = b.dataset.stKey === curSt;
      b.style.borderColor = active ? "var(--aio-acc)" : "";
      b.style.background = active ? "rgba(var(--aio-acc-rgb),.24)" : "";
      b.style.color = active ? "#fff" : "";
    });
  };

  styleKeys.forEach((sk) => {
    const sb = bindText(node, el("button", "aio-btn"), "st_" + sk);
    sb.dataset.stKey = sk;
    sb.style.padding = "4px 4px";
    sb.style.fontSize = "10.5px";
    sb.onclick = () => {
      const nextSt = readState(node).promptStyle === sk ? "" : sk;
      writeState(node, { promptStyle: nextSt });
      refreshStyleUI();
      styleBody.classList.remove("open");
    };
    styleBtnEls.push(sb);
    styleGrid.appendChild(sb);
  });

  const clrStyleBtn = bindText(node, el("button", "aio-btn"), "styleClear");
  clrStyleBtn.style.width = "100%";
  clrStyleBtn.style.padding = "3px 6px";
  clrStyleBtn.style.fontSize = "10px";
  clrStyleBtn.onclick = () => {
    writeState(node, { promptStyle: "" });
    refreshStyleUI();
    styleBody.classList.remove("open");
  };

  styleBody.append(styleGrid, clrStyleBtn);
  refreshStyleUI();
  if (!node._aioI18nNodes) node._aioI18nNodes = [];
  node._aioI18nNodes.push(refreshStyleUI);

  styleBtn.onclick = (e) => {
    e.stopPropagation();
    const wasOpen = styleBody.classList.contains("open");
    document.querySelectorAll(".aio-acc-body.open").forEach((elOpen) => elOpen.classList.remove("open"));
    styleBody.classList.toggle("open", !wasOpen);
  };
  styleBody.onclick = (e) => e.stopPropagation();
  llmBox.append(styleBtn, llmCfgBtn, llmBtn);

  pHead.append(llmBox, llmBody, styleBody);
  col.append(pHead, txt);

  const genBtn = bindText(node, el("button", "aio-btn primary"), "runGen");
  genBtn.style.width = "100%";
  genBtn.onclick = () => {
    if (node._aioUpscaling) {
      const lang = readState(node).lang;
      const busyMsg = lang === "en" ? "Upscale is still running, please wait..." : (lang === "zh" ? "高清放大正在运行中，请稍候..." : "Апскейл ещё выполняется, дождитесь завершения...");
      aioNotify(node, busyMsg, "warn");
      return;
    }

    const cur = readState(node);
    if (!cur.model || cur.model === "None") {
      aioNotify(node, tr(cur, "errNoModel"), "warn");
      return;
    }
    if (!cur.clip || cur.clip === "None") {
      aioNotify(node, tr(cur, "errNoClip"), "warn");
      return;
    }
    if (!cur.vae || cur.vae === "None") {
      aioNotify(node, tr(cur, "errNoVae"), "warn");
      return;
    }
    const mLow = cur.model.toLowerCase();
    const cLow = cur.clip.toLowerCase();
    if ((cur.isGGUF && !mLow.endsWith(".gguf")) || (!cur.isGGUF && mLow.endsWith(".gguf")) ||
        (cur.isClipGGUF && !cLow.endsWith(".gguf")) || (!cur.isClipGGUF && cLow.endsWith(".gguf"))) {
      aioNotify(node, tr(cur, "errMismatchGguf"), "error");
      return;
    }
    if (node._aioSyncOrig) node._aioSyncOrig();
    app.graph?.setDirtyCanvas?.(true, true);
    if (node._aioToastWrap) node._aioToastWrap.innerHTML = "";
    app.queuePrompt?.(0);
  };

  col.appendChild(genBtn);

  const negWrap = el("div", "aio-acc-wrap");
  const negHead = el("div", "aio-acc-head");
  let negOpen = false;
  const negTitle = el("span");
  const syncNegTitle = () => {
    negTitle.textContent = tr(readState(node), "negPrompt") + (negOpen ? " ▾" : " ▸");
  };
  syncNegTitle();
  node._aioI18nNodes.push(syncNegTitle);

  negHead.appendChild(negTitle);

  const negBody = el("div", "aio-acc-body");
  const negTxt = bindText(node, el("textarea", "aio-txt"), "negPh", "placeholder");
  negTxt.style.minHeight = "44px";
  negTxt.value = st.negPrompt || "";
  negTxt.onchange = () => writeState(node, { negPrompt: negTxt.value });
  negBody.appendChild(negTxt);

  negHead.onclick = (e) => {
    e.stopPropagation();
    const wasOpen = negBody.classList.contains("open");
    document.querySelectorAll(".aio-acc-body.open").forEach((elOpen) => elOpen.classList.remove("open"));
    negOpen = !wasOpen;
    negBody.classList.toggle("open", negOpen);
    syncNegTitle();
  };
  negBody.onclick = (e) => e.stopPropagation();
  negWrap.append(negHead, negBody);
  col.appendChild(negWrap);

  const genRandSeed = () => Math.floor(Math.random() * 9007199254740991) + 1;
  const fmtAgo = (ts) => {
    if (!ts) return "";
    const diff = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    if (diff < 60) return diff + "s";
    if (diff < 3600) return Math.floor(diff / 60) + "m";
    if (diff < 86400) return Math.floor(diff / 3600) + "h";
    return Math.floor(diff / 86400) + "d";
  };

    const sRow = el("div", "aio-row");
  sRow.style.gap = "4px";
  sRow.appendChild(bindText(node, el("span", "aio-lbl"), "seed"));
  const sInp = el("input", "aio-inp");
  sInp.type = "number";
  sInp.value = st.seed;
  sInp.style.flex = "1";
  sInp.style.minWidth = "0";
  node._aioSeedInp = sInp;

  const diceBtn = el("button", "aio-hist-btn", "🎲");
  diceBtn.style.padding = "3px 6px";
  diceBtn.style.flex = "none";

  const copySeedBtn = el("button", "aio-hist-btn", "📋");
  copySeedBtn.style.padding = "3px 6px";
  copySeedBtn.style.flex = "none";
  copySeedBtn.title = "Copy Seed";
  copySeedBtn.onclick = (e) => {
    e.stopPropagation();
    navigator.clipboard?.writeText(String(sInp.value || ""));
    copySeedBtn.textContent = "✓";
    setTimeout(() => { copySeedBtn.textContent = "📋"; }, 1200);
  };

  const chkFix = document.createElement("input"); chkFix.type = "checkbox"; chkFix.checked = !!st.seedFix;
  const chkRnd = document.createElement("input"); chkRnd.type = "checkbox"; chkRnd.checked = !!st.seedRandom;

  const setSeedMode = (isFix) => {
    chkFix.checked = isFix;
    chkRnd.checked = !isFix;
    writeState(node, { seedFix: isFix, seedRandom: !isFix });
  };

  diceBtn.onclick = () => {
    const rnd = genRandSeed();
    sInp.value = rnd;
    writeState(node, { seed: rnd });
  };

  sInp.onchange = () => {
    const val = Math.max(0, parseInt(sInp.value, 10) || 1);
    sInp.value = val;
    writeState(node, { seed: val });
    setSeedMode(true);
  };
  chkFix.onchange = () => setSeedMode(true);
  chkRnd.onchange = () => {
    setSeedMode(false);
    const rnd = genRandSeed();
    sInp.value = rnd;
    writeState(node, { seed: rnd });
  };

  sRow.append(sInp, diceBtn, copySeedBtn);
  col.appendChild(sRow);

  const hHead = el("div", "aio-lbl");
  const hLeft = el("div", "aio-row");
  hLeft.style.gap = "8px";
  const lFix = el("label", "aio-chk"); lFix.append(chkFix, bindText(node, el("span"), "fix"));
  const lRnd = el("label", "aio-chk"); lRnd.append(chkRnd, bindText(node, el("span"), "random"));
  hLeft.append(bindText(node, el("span"), "histSeed"), lFix, lRnd);
  hHead.appendChild(hLeft);

  const clrHistBtn = el("button", "aio-hist-btn", "✕");
  clrHistBtn.onclick = () => {
    writeState(node, { seedHistory: [] });
    if (node._aioRenderHist) node._aioRenderHist();
  };
  hHead.appendChild(clrHistBtn);
  col.appendChild(hHead);

  const histWrap = el("div", "aio-hist-wrap");
  const hist = el("div", "aio-hist");
  const moreBtn = el("button", "aio-hist-more");
  moreBtn.style.display = "none";
  histWrap.append(hist, moreBtn);

  const setExpanded = (open) => {
    const cur = readState(node);
    if (!open || cur.seedHistory.length <= 3) {
      histWrap.classList.remove("expanded");
      moreBtn.textContent = "▾ " + cur.seedHistory.length;
    } else {
      histWrap.classList.add("expanded");
      moreBtn.textContent = "▴";
    }
    node._aioRenderHist();
  };

  node._aioCloseHist = () => {
    if (histWrap.classList.contains("expanded")) setExpanded(false);
  };
  moreBtn.onclick = (e) => {
    e.stopPropagation();
    setExpanded(!histWrap.classList.contains("expanded"));
  };
  histWrap.onclick = (e) => e.stopPropagation();

  node._aioPushSeed = (seedVal) => {
    const clean = Number(seedVal);
    if (!Number.isFinite(clean) || clean < 0) return;
    const cur = readState(node);
    const list = cur.seedHistory.map((x) => (typeof x === "object" ? x : { seed: Number(x), ts: 0 }));
    if (list.length > 0 && list.at(0).seed === clean && (Date.now() - (list.at(0).ts || 0)) < 500) return;
    const nextHist = new Array({ seed: clean, ts: Date.now() }, ...list.filter((x) => x.seed !== clean)).slice(0, 10);
    writeState(node, { seed: clean, seedHistory: nextHist });
    if (node._aioSeedInp) node._aioSeedInp.value = clean;
    if (node._aioRenderHist) node._aioRenderHist();
  };

  node._aioRenderHist = () => {
    hist.innerHTML = "";
    const cur = readState(node);
    const total = cur.seedHistory.length;
    const isExp = histWrap.classList.contains("expanded") && total > 3;

    if (total > 3) {
      moreBtn.style.display = "block";
      moreBtn.textContent = isExp ? "▴" : "▾ +" + (total - 3);
    } else {
      moreBtn.style.display = "none";
      histWrap.classList.remove("expanded");
    }

    const visible = isExp ? cur.seedHistory.slice(0, 10) : cur.seedHistory.slice(0, 3);
    visible.forEach((rawItem) => {
      const sd = typeof rawItem === "object" ? rawItem.seed : Number(rawItem);
      const ts = typeof rawItem === "object" ? rawItem.ts : 0;
      const item = el("div", "aio-hist-item");
      const left = el("span", null, String(sd));
      const right = el("div", "aio-row");
      if (ts) {
        const ago = el("span", null, fmtAgo(ts));
        ago.style.cssText = "font-size:9px;color:#6b6b72;";
        right.appendChild(ago);
      }
      const btn = el("button", "aio-hist-btn", "↑");
      btn.onclick = (e) => {
        e.stopPropagation();
        sInp.value = sd;
        writeState(node, { seed: sd });
        setSeedMode(true);
        setExpanded(false);
      };
      right.appendChild(btn);
      item.append(left, right);
      hist.appendChild(item);
    });

    for (let i = visible.length; i < 3; i++) {
      const empty = el("div", "aio-hist-item empty", "none");
      hist.appendChild(empty);
    }
    if (isExp) {
      hist.appendChild(moreBtn);
    } else if (moreBtn.parentNode !== histWrap) {
      histWrap.appendChild(moreBtn);
    }
  };

  node._aioRenderHist();
  col.appendChild(histWrap);

  const tBox = el("div", "aio-timer-box");
  const rTot = el("div", "aio-trow");
  const lTot = bindText(node, el("span", "aio-tlbl"), "totTime");
  const vTot = el("span", null, "00:00.00");
  vTot.style.color = "var(--aio-acc)";
  rTot.append(lTot, vTot);

  const rGen = el("div", "aio-trow");
  const lGen = bindText(node, el("span", "aio-tlbl"), "genTime");
  const vGen = el("span", null, "00:00.00");
  vGen.style.color = "#3ec371";
  rGen.append(lGen, vGen);

  const posCar = (pct) => "calc(" + pct + "% - " + (4 + pct * 0.12) + "px)";

  const trkTot = el("div", "aio-prog-trk");
  const fillTot = el("div", "aio-prog-fill");
  const turt = el("div", "aio-runner", "🏎️");
  turt.style.cssText = "position:absolute;top:-10px;left:-4px;font-size:14px;line-height:1;pointer-events:none;transition:left .1s linear;transform:scaleX(-1);z-index:2;";
  trkTot.append(fillTot, turt);
  const trkGen = el("div", "aio-prog-trk");
  const fillGen = el("div", "aio-prog-fill gen");
  const rab = el("div", "aio-runner", "🏎️");
  rab.style.cssText = "position:absolute;top:-10px;left:-4px;font-size:14px;line-height:1;pointer-events:none;transition:left .1s linear;transform:scaleX(-1);z-index:2;";
  trkGen.append(fillGen, rab);
  tBox.append(rTot, rGen, trkTot, trkGen);
  let genStart = null;
  let genFinalMs = null;
  let genPct = 0;
  node._aioTimerTick = () => {
    const ms = SMP.getElapsedMs();
    const run = SMP.isRunning();
    vTot.textContent = ms != null ? SMP.formatDuration(ms) : "00:00.00";
    vTot.style.color = run ? "var(--aio-acc)" : "var(--aio-txt)";
    if (genStart != null) {
      const gMs = performance.now() - genStart;
      vGen.textContent = SMP.formatDuration(gMs);
      vGen.style.color = "#3ec371";
    } else if (genFinalMs != null) {
      vGen.textContent = SMP.formatDuration(genFinalMs);
      vGen.style.color = "#a7f3d0";
    }
    const totPct = run ? Math.min(98, 12 + genPct * 0.72) : (genFinalMs != null ? 100 : 0);
    fillTot.style.width = totPct + "%";
    turt.style.left = posCar(totPct);
  };
  node._aioExecStartFn = () => {
    genStart = null;
    genFinalMs = null;
    genPct = 0;
    vGen.textContent = "00:00.00";
    fillGen.style.width = "0%";
    rab.style.left = posCar(0);
    fillTot.style.width = "0%";
    turt.style.left = posCar(0);
  };
  node._aioProgressFn = (e) => {
    const v = e?.detail?.value || 0;
    const m = e?.detail?.max || 1;
    if (v > 0 && genStart == null && genFinalMs == null) {
      genStart = performance.now();
    }
    genPct = Math.max(0, Math.min(100, (v / m) * 100));
    fillGen.style.width = genPct + "%";
    rab.style.left = posCar(genPct);
    if (v >= m && genStart != null) {
      genFinalMs = performance.now() - genStart;
      genStart = null;
    }
  };
  api.addEventListener("execution_start", node._aioExecStartFn);
  api.addEventListener("progress", node._aioProgressFn);
  col.appendChild(tBox);
  const prev = el("div", "aio-prev");
  prev.textContent = tr(st, "livePrev");
  node._aioI18nNodes.push(() => {
    if (!prev.querySelector("img")) prev.textContent = tr(readState(node), "livePrev");
  });
  node._aioLivePrev = prev;
  col.appendChild(prev);
  return col;
}
function buildCol4(node, st) {
  const col = el("div", "aio-col");

  const tabBar = el("div", "aio-row");
  tabBar.style.gap = "5px";
  const tabSave = bindText(node, el("button", "aio-btn"), "saveImg");
  const tabCmp = bindText(node, el("button", "aio-btn"), "cmpTitle");
  tabSave.style.cssText = "flex:1;padding:4px 8px;font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;";
  tabCmp.style.cssText = "flex:1;padding:4px 8px;font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;";
  tabBar.append(tabSave, tabCmp);
  col.appendChild(tabBar);

  const saveWrap = el("div");
  saveWrap.style.cssText = "flex:1;min-height:80px;display:flex;flex-direction:column;";
  const savePrev = el("div", "aio-prev");
  savePrev.textContent = tr(st, "savePrev");
  if (!node._aioI18nNodes) node._aioI18nNodes = [];
  node._aioI18nNodes.push(() => {
    if (!savePrev.querySelector("img")) savePrev.textContent = tr(readState(node), "savePrev");
  });
  const saveMetaBar = el("div", "aio-row");
  saveMetaBar.style.cssText = "justify-content:center;align-items:center;gap:8px;padding:3px 4px 0;flex:none;";
  const saveDim = el("div", "aio-dim-bar", "— × —");
  saveDim.style.padding = "0";
  const batchNav = el("div", "aio-row");
  batchNav.style.cssText = "display:none;align-items:center;gap:4px;background:var(--aio-inp);border:1px solid var(--aio-brd);border-radius:6px;padding:1px 5px;";
  const bPrevBtn = el("button", "aio-hist-btn", "◀");
  bPrevBtn.style.cssText = "padding:1px 6px;font-size:10px;line-height:1.2;";
  const bIdxLbl = el("span", null, "1 / 1");
  bIdxLbl.style.cssText = "font-family:ui-monospace,Consolas,monospace;font-size:10.5px;font-weight:700;min-width:34px;text-align:center;color:var(--aio-txt);";
  const bNextBtn = el("button", "aio-hist-btn", "▶");
  bNextBtn.style.cssText = "padding:1px 6px;font-size:10px;line-height:1.2;";
  batchNav.append(bPrevBtn, bIdxLbl, bNextBtn);
  saveMetaBar.append(saveDim, batchNav);
  node._aioSavePrev = savePrev;
  node._aioSaveDim = saveDim;
  node._aioBatchNav = batchNav;
  node._aioBatchIdxLbl = bIdxLbl;
  bPrevBtn.onclick = (e) => {
    e.stopPropagation();
    if (node._aioSelectBatchIdx) node._aioSelectBatchIdx(-1, true);
  };
  bNextBtn.onclick = (e) => {
    e.stopPropagation();
    if (node._aioSelectBatchIdx) node._aioSelectBatchIdx(1, true);
  };
  saveWrap.append(savePrev, saveMetaBar);

  const cmpWrap = el("div");
  cmpWrap.style.cssText = "flex:1;min-height:80px;display:none;flex-direction:column;";
  const cmp = el("div", "aio-cmp");
  const before = bindText(node, el("div", "aio-cmp-before"), "cmpBefore");
  const after = bindText(node, el("div", "aio-cmp-after"), "cmpAfter");
  const line = el("div", "aio-cmp-line");
  const knob = el("div", "aio-cmp-knob", "↔");
  line.appendChild(knob);
  cmp.append(before, after, line);
  node._aioBeforeEl = before;
  node._aioAfterEl = after;

  const setSplit = (pct) => {
    const p = Math.max(0, Math.min(100, pct));
    after.style.clipPath = "inset(0 0 0 " + p + "%)";
    line.style.left = p + "%";
    writeState(node, { comparePos: p });
  };
  setSplit(st.comparePos ?? 50);

  let dragging = false;
  cmp.onpointerdown = (e) => {
    if (e.button !== 0) return;
    dragging = true;
    cmp.setPointerCapture(e.pointerId);
    const r = cmp.getBoundingClientRect();
    setSplit(((e.clientX - r.left) / r.width) * 100);
  };
  cmp.onpointermove = (e) => {
    if (!dragging) return;
    const r = cmp.getBoundingClientRect();
    setSplit(((e.clientX - r.left) / r.width) * 100);
  };
  cmp.onpointerup = () => { dragging = false; };

  const dimSplit = el("div", "aio-dim-split");
  const dimBef = el("div", null, "— × —");
  const dimAft = el("div", null, "— × —");
  dimSplit.append(dimBef, dimAft);
  node._aioDimBef = dimBef;
  node._aioDimAft = dimAft;
  cmpWrap.append(cmp, dimSplit);

  const switchViewTab = (mode) => {
    const isCmp = mode === "cmp";
    saveWrap.style.display = isCmp ? "none" : "flex";
    cmpWrap.style.display = isCmp ? "flex" : "none";
    [tabSave, tabCmp].forEach((b, idx) => {
      const active = (idx === 0 && !isCmp) || (idx === 1 && isCmp);
      b.classList.toggle("active", active);
      b.style.borderColor = active ? "var(--aio-acc)" : "";
      b.style.background = active ? "rgba(var(--aio-acc-rgb),.22)" : "";
      b.style.color = active ? "#fff" : "";
    });
    writeState(node, { viewTab: mode });
  };
  tabSave.onclick = () => switchViewTab("save");
  tabCmp.onclick = () => switchViewTab("cmp");
  switchViewTab(st.viewTab || "save");

  col.append(saveWrap, cmpWrap);

  const saveCfgWrap = el("div", "aio-acc-wrap");
  saveCfgWrap.style.position = "static";
  const saveCfgHead = el("button", "aio-btn", "⚙");
  saveCfgHead.style.padding = "5px 7px";
  const saveCfgBody = el("div", "aio-acc-body");
  saveCfgBody.style.top = "auto";
  saveCfgBody.style.bottom = "calc(100% + 4px)";
  saveCfgBody.style.left = "0";
  saveCfgBody.style.right = "0";
  const r1 = el("div", "aio-grid3");
  const mkField = (key, control) => {
    const b = el("div");
    b.appendChild(bindText(node, el("div", "aio-lbl"), key));
    b.appendChild(control);
    return b;
  };
  const prefInp = el("input", "aio-inp");
  prefInp.value = st.savePrefix || "ComfyUI";
  prefInp.onchange = () => writeState(node, { savePrefix: prefInp.value });
  r1.append(
    mkField("fmt", makeSelect(["PNG", "JPG", "WEBP"], st.saveFormat, (v) => writeState(node, { saveFormat: v }))),
    mkField("mode", makeSelect(["Save", "Preview"], st.saveMode, (v) => writeState(node, { saveMode: v }))),
    mkField("prefix", prefInp)
  );
  saveCfgBody.appendChild(r1);
  const tagRow = el("div", "aio-grid3");
  tagRow.style.gridTemplateColumns = "repeat(4, 1fr)";
  tagRow.style.marginTop = "2px";
  const makeTagToggle = (key, stateProp) => {
    const btn = bindText(node, el("button", "aio-btn"), key);
    btn.style.padding = "3px 4px";
    btn.style.fontSize = "10px";
    const syncStyle = () => {
      const on = !!readState(node)[stateProp];
      btn.style.borderColor = on ? "var(--aio-acc)" : "";
      btn.style.background = on ? "rgba(var(--aio-acc-rgb),.22)" : "";
      btn.style.color = on ? "#fff" : "";
    };
    syncStyle();
    btn.onclick = () => {
      const nextVal = !readState(node)[stateProp];
      writeState(node, { [stateProp]: nextVal });
      syncStyle();
    };
    return btn;
  };
  tagRow.append(
    makeTagToggle("tagDate", "saveAddDate"),
    makeTagToggle("tagModel", "saveAddModel"),
    makeTagToggle("tagSeed", "saveAddSeed"),
    makeTagToggle("tagMeta", "saveMeta")
  );
  saveCfgBody.appendChild(tagRow);
  saveCfgHead.onclick = (e) => {
    e.stopPropagation();
    const wasOpen = saveCfgBody.classList.contains("open");
    document.querySelectorAll(".aio-acc-body.open").forEach((elOpen) => elOpen.classList.remove("open"));
    saveCfgBody.classList.toggle("open", !wasOpen);
  };
  saveCfgBody.onclick = (e) => e.stopPropagation();
  saveCfgWrap.append(saveCfgHead, saveCfgBody);

  const genHistWrap = el("div", "aio-acc-wrap");
  genHistWrap.style.position = "static";
  const genHistBtn = bindText(node, el("button", "aio-btn"), "genHist");
  genHistBtn.style.cssText = "padding:5px 8px;white-space:nowrap;flex:none;";
  const genHistBody = el("div", "aio-acc-body aio-gen-hist-body");
  genHistBody.style.cssText = "top:auto;bottom:calc(100% + 4px);left:0;right:0;max-height:310px;overflow-y:auto;z-index:165;";

  const renderGenHist = () => {
    genHistBody.innerHTML = "";
    const cur = readState(node);
    const list = Array.isArray(cur.genHistory) ? cur.genHistory : [];
    const topBar = el("div", "aio-row");
    topBar.style.justifyContent = "space-between";
    const titleEl = el("span", "aio-lbl", `${tr(cur, "genHist")} (${list.length}/10)`);
    const clrBtn = el("button", "aio-hist-btn", "✕");
    clrBtn.title = cur.lang === "en" ? "Clear history" : (cur.lang === "zh" ? "清空历史" : "Очистить историю");
    clrBtn.onclick = (e) => {
      e.stopPropagation();
      writeState(node, { genHistory: [] });
      renderGenHist();
    };
    topBar.append(titleEl, clrBtn);
    genHistBody.appendChild(topBar);

    if (!list.length) {
      const emptyEl = el("div", null, tr(cur, "noPhoto"));
      emptyEl.style.cssText = "text-align:center;padding:18px 8px;color:var(--aio-sub);font-size:11px;font-style:italic;";
      genHistBody.appendChild(emptyEl);
      return;
    }

    const grid = el("div");
    grid.style.cssText = "display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px;";
    list.forEach((item, idx) => {
      const card = el("div");
      card.style.cssText = "background:var(--aio-card);border:1px solid var(--aio-brd);border-radius:6px;overflow:hidden;cursor:pointer;display:flex;flex-direction:column;transition:border-color .15s,transform .12s;";
      card.onmouseenter = () => { card.style.borderColor = "var(--aio-acc)"; };
      card.onmouseleave = () => { card.style.borderColor = "var(--aio-brd)"; };

      const thumbBox = el("div");
      thumbBox.style.cssText = "width:100%;aspect-ratio:1/1;background:#0a0b0f;position:relative;overflow:hidden;display:flex;align-items:center;justify-content:center;";
      const firstFin = item.finList?.[0] || item.fin;
      if (firstFin && firstFin.filename) {
        const im = document.createElement("img");
        im.src = imgUrl(firstFin);
        im.style.cssText = "width:100%;height:100%;object-fit:cover;display:block;";
        thumbBox.appendChild(im);
      }
      const bCount = Array.isArray(item.finList) ? item.finList.length : 0;
      if (bCount > 1) {
        const bBadge = el("span", null, `×${bCount}`);
        bBadge.style.cssText = "position:absolute;top:3px;right:3px;background:rgba(0,0,0,.78);color:#fff;font-size:9px;font-weight:700;padding:1px 4px;border-radius:4px;border:1px solid rgba(255,255,255,.2);";
        thumbBox.appendChild(bBadge);
      }

      const meta = el("div");
      meta.style.cssText = "padding:3px 4px;font-family:ui-monospace,Consolas,monospace;font-size:9px;color:var(--aio-sub);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:center;";
      meta.textContent = item.seed != null ? `#${idx + 1} • ${item.seed}` : `#${idx + 1}`;

      card.append(thumbBox, meta);
      card.onclick = (e) => {
        e.stopPropagation();
        const fList = Array.isArray(item.finList) && item.finList.length ? item.finList : (item.fin ? [item.fin] : []);
        const bList = Array.isArray(item.befList) && item.befList.length ? item.befList : (item.bef ? [item.bef] : []);
        const aList = Array.isArray(item.aftList) && item.aftList.length ? item.aftList : (item.aft ? [item.aft] : []);
        writeState(node, {
          lastFinImg: fList[0] || null,
          lastBefImg: bList[0] || null,
          lastAftImg: aList[0] || null,
          batchFinImgs: fList,
          batchBefImgs: bList,
          batchAftImgs: aList,
          batchIdx: 0,
        });
        if (node._aioApplyBatchView) node._aioApplyBatchView(fList, bList, aList, 0, true);
        if (item.seed != null && node._aioSeedInp) {
          node._aioSeedInp.value = item.seed;
        }
        genHistBody.classList.remove("open");
      };
      grid.appendChild(card);
    });
    genHistBody.appendChild(grid);
  };
  node._aioRenderGenHist = renderGenHist;
  if (!node._aioI18nNodes) node._aioI18nNodes = [];
  node._aioI18nNodes.push(renderGenHist);

  genHistBtn.onclick = (e) => {
    e.stopPropagation();
    const wasOpen = genHistBody.classList.contains("open");
    document.querySelectorAll(".aio-acc-body.open").forEach((elOpen) => elOpen.classList.remove("open"));
    if (!wasOpen) {
      renderGenHist();
      genHistBody.classList.add("open");
    }
  };
  genHistBody.onclick = (e) => e.stopPropagation();
  genHistWrap.append(genHistBtn, genHistBody);

  const btnRow = el("div", "aio-row");
  btnRow.style.position = "relative";
  btnRow.style.gap = "4px";
  const upBtn = bindText(node, el("button", "aio-btn"), "upscale");

  upBtn.style.flex = "1";
  upBtn.style.padding = "5px 6px";
  upBtn.onclick = async () => {
    const info = node._aioBeforeImgInfo || node._aioLastImgInfo;
    const liveSvrModel = node._aioSvrModelSel?.value || readState(node).svrModel || "";
    const liveSvrVae = node._aioSvrVaeSel?.value || readState(node).svrVae || "";
    if (liveSvrModel !== readState(node).svrModel || liveSvrVae !== readState(node).svrVae) {
      writeState(node, { svrModel: liveSvrModel, svrVae: liveSvrVae });
    }
    const curSvr = readState(node);
    if (!curSvr.svrModel || curSvr.svrModel === "Auto / None" || curSvr.svrModel === "None") {
      aioNotify(node, tr(curSvr, "errNotSeedvr2"), "warn");
      return;
    }

    if (!info) {
      const old = upBtn.textContent;
      upBtn.textContent = tr(readState(node), "noPhoto");
      setTimeout(() => { upBtn.textContent = old; }, 1200);
      return;
    }
    const prevTxt = upBtn.textContent;
    node._aioUpscaling = true;
    upBtn.innerHTML = "<span class='aio-spin'>⏳</span>";
    upBtn.disabled = true;
    try {
      const r = await api.fetchApi("/aio_studio/api/upscale_seedvr2", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ state: readState(node), image: info, fallback_image: node._aioLastImgInfo || null }),
      });

      const res = await r.json();
      if (res.interrupted) return;
      if (!res.ok) throw new Error(res.error || "SeedVR2 error");
      const setDimFromUrl = (url, tagEl) => {
        if (!url || !tagEl) return;
        const probe = new Image();
        probe.onload = () => { tagEl.textContent = probe.naturalWidth + " × " + probe.naturalHeight; };
        probe.src = url;
      };
      const curB = readState(node);
      const bIdx = Math.max(0, Number(curB.batchIdx) || 0);
      if (res.images?.[0]) {
        node._aioLastImgInfo = res.images[0];
        const nextFinList = Array.isArray(curB.batchFinImgs) && curB.batchFinImgs.length ? [...curB.batchFinImgs] : [res.images[0]];
        nextFinList[bIdx] = res.images[0];
        SESSION_IMGS.set(node.id, { ...(SESSION_IMGS.get(node.id) || {}), fin: res.images[0], finList: nextFinList, idx: bIdx });
        writeState(node, { lastFinImg: res.images[0], batchFinImgs: nextFinList });
        const u = imgUrl(res.images[0]);
        showImgIn(node._aioSavePrev, u);
        showImgIn(node._aioLivePrev, u);
        setDimFromUrl(u, node._aioSaveDim);
      }
      if (res.aio_after?.[0] && node._aioAfterEl) {
        const nextAftList = Array.isArray(curB.batchAftImgs) && curB.batchAftImgs.length ? [...curB.batchAftImgs] : [res.aio_after[0]];
        nextAftList[bIdx] = res.aio_after[0];
        SESSION_IMGS.set(node.id, { ...(SESSION_IMGS.get(node.id) || {}), aft: res.aio_after[0], aftList: nextAftList, idx: bIdx });
        writeState(node, { lastAftImg: res.aio_after[0], batchAftImgs: nextAftList });
        const au = imgUrl(res.aio_after[0]);
        node._aioAfterEl.style.backgroundImage = "url('" + au + "')";
        node._aioAfterEl.style.backgroundSize = "contain";
        node._aioAfterEl.style.backgroundPosition = "center";
        node._aioAfterEl.style.backgroundRepeat = "no-repeat";
        setDimFromUrl(au, node._aioDimAft);
      }
    } catch (e) {
      aioNotify(node, "SeedVR2: " + e.message, "error");
    } finally {
      node._aioUpscaling = false;
      upBtn.textContent = prevTxt;
      upBtn.disabled = false;
    }
  };

  const saveBtn = el("button", "aio-btn", "💾");
  saveBtn.style.padding = "5px 8px";
  saveBtn.onclick = async () => {
    const info = node._aioLastImgInfo;
    if (!info) {
      const old = saveBtn.textContent;
      saveBtn.textContent = "—";
      setTimeout(() => { saveBtn.textContent = old; }, 1000);
      return;
    }
    const cur = readState(node);
    const fmt = (cur.saveFormat || "PNG").toUpperCase();
    const ext = fmt === "JPG" ? "jpg" : fmt.toLowerCase();
    const mime = fmt === "JPG" ? "image/jpeg" : (fmt === "WEBP" ? "image/webp" : "image/png");
    const parts = [cur.savePrefix || "ComfyUI"];
    if (cur.saveAddDate) {
      const d = new Date();
      parts.push(d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"));
    }
    if (cur.saveAddModel && cur.model) {
      const cleanModel = cur.model.split(/[\\/]/).pop().replace(/\.[^.]+$/, "");
      if (cleanModel) parts.push(cleanModel);
    }
    if (cur.saveAddSeed && cur.seed != null) {
      parts.push(String(cur.seed));
    }
    const suggestedName = parts.join("_") + "." + ext;
    try {
      const resp = await fetch(imgUrl(info));
      if (!resp.ok) throw new Error("Download error");
      const blob = await resp.blob();
      if (window.showSaveFilePicker) {
        const handle = await window.showSaveFilePicker({
          suggestedName,
          types: [{ description: fmt + " Image", accept: { [mime]: ["." + ext] } }],
        });
        const writable = await handle.createWritable();
        await writable.write(blob);
        await writable.close();
      } else {
        const a = document.createElement("a");
a.href = URL.createObjectURL(blob);
a.download = suggestedName;
a.click();
setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const old = saveBtn.textContent;
saveBtn.style.background = "#3ec371";
saveBtn.style.borderColor = "#3ec371";
saveBtn.style.color = "#fff";
saveBtn.textContent = "✓";
setTimeout(() => {
saveBtn.style.background = "";
saveBtn.style.borderColor = "";
saveBtn.style.color = "";
saveBtn.textContent = old;
}, 1200);
} catch (err) {
if (err?.name !== "AbortError") {
const old = saveBtn.textContent;
saveBtn.textContent = "!";
setTimeout(() => { saveBtn.textContent = old; }, 1200);
}
}
};
btnRow.append(saveCfgWrap, genHistWrap, upBtn, saveBtn);
col.appendChild(btnRow);
return col;
}
function buildCol6(node, st) {
  const col = el("div", "aio-col");
  col.style.cssText = "width:120px;flex:none;position:relative;padding:8px 6px;";

  const slots = [
    { name: "IMAGE",     top: 26,  color: "#64b5f6" }, // Синий (IMAGE)
    { name: "RAW IMAGE", top: 62,  color: "#64b5f6" }, // Синий (IMAGE)
    { name: "CONDITION", top: 98,  color: "#ffa931" }, // Оранжевый (CONDITIONING)
    { name: "LATENT",    top: 134, color: "#ff9cf9" }, // Розовый (LATENT)
    { name: "MASK",      top: 169, color: "#81c784" }, // Зелёный (MASK)
    { name: "VAE",       top: 205, color: "#ff6e6e" }, // Красный (VAE)
    { name: "CLIP",      top: 241, color: "#ffd500" }, // Жёлтый (CLIP)
    { name: "MODEL",     top: 277, color: "#b39ddb" }, // Сиреневый (MODEL)
    { name: "STRING",    top: 313, color: "#90a4ae" }, // Серо-голубой (STRING)
    { name: "SEED",      top: 349, color: "#78909c" }, // Стальной серый (INT)
  ];

  slots.forEach((sl, index) => {
    const badge = el("div");
    const output = node.outputs?.[index];
    const socketColor = output?.color_on || output?.color || sl.color;

    badge.style.cssText = `position:absolute;left:6px;right:10px;top:${sl.top}px;height:25px;display:flex;align-items:center;justify-content:flex-end;padding:0 8px;background:var(--aio-card);border:1px solid var(--aio-brd);border-right:3px solid ${socketColor};border-radius:6px;font-size:11px;font-weight:700;letter-spacing:.04em;color:var(--aio-txt);pointer-events:none;`;

    badge.textContent = sl.name;
    col.appendChild(badge);
  });

  return col;
}
function imgUrl(info) {
  if (!info || !info.filename) return "";
  const p = new URLSearchParams({ filename: info.filename, subfolder: info.subfolder || "", type: info.type || "output" });
  return api.apiURL("/view?" + p.toString());
}

function showImgIn(box, url) {
  if (!box || !url) return;
  box.innerHTML = "";
  const im = document.createElement("img");
  im.src = url;
  im.style.cssText = "width:100%;height:100%;object-fit:contain;display:block;";
  box.appendChild(im);
}

async function setupStudioNode(node) {
  injectCSS();
  node.flags = node.flags || {};
  node.flags.no_title = true;
  node.size = new Array(1180, 380);
  node.computeSize = () => new Array(1180, 380);

  const outputPositions = [
    43,  // IMAGE
    67,  // RAW IMAGE
    91,  // CONDITION
    115, // LATENT
    139, // MASK
    163, // VAE
    187, // CLIP
    211, // MODEL
    235, // STRING
    259  // SEED
  ];

  const positionAioOutputs = () => {
    if (!Array.isArray(node.outputs)) return;

    node.outputs.forEach((output, index) => {
      if (!output) return;

      output.label = " ";
      output.pos = [
        node.size[0],
        outputPositions[index] ?? (16 + index * 24)
      ];
    });
  };

  positionAioOutputs();

  try {
    Object.defineProperty(node, "imgs", { get: () => [], set: () => {}, configurable: true });
  } catch {}

  let curNodeH = 380;
  let lastAppliedH = 366;

  node.onDrawBackground = () => {
    if (node.size && node.size[1] < 380) {
      node.size[1] = 380;
    }
    positionAioOutputs();
  };

  const origW = node.widgets?.find((w) => w.name === "studio_state");
  if (origW) {
    origW.type = "hidden";
    origW.hidden = true;
    origW.serialize = true;
    origW.computeSize = () => [0, -4];
    origW.serializeValue = () => JSON.stringify(readState(node));
  }

  const root = el("div", "aio-root");
  const toastWrap = el("div", "aio-toast-wrap");
  node._aioToastWrap = toastWrap;
  root.appendChild(toastWrap);
  node._aioRootEl = root;
  applyNodeTheme(root, readState(node));
  const closeAllNodePopups = (exceptEl = null) => {
    root.querySelectorAll(".aio-acc-body.open").forEach((elOpen) => {
      if (!exceptEl || (!elOpen.contains(exceptEl) && !elOpen.parentElement?.contains(exceptEl))) {
        elOpen.classList.remove("open");
      }
    });
    root.querySelectorAll(".aio-dsel.open").forEach((elOpen) => {
      if (!exceptEl || !elOpen.contains(exceptEl)) {
        elOpen.classList.remove("open");
      }
    });
  };
  root.addEventListener("click", (e) => {
    closeAllInfoPops();
    closeAllNodePopups(e.target);
    if (!e.target?.closest?.(".aio-loras-wrap") && node._aioCloseLoras) node._aioCloseLoras();
    if (!e.target?.closest?.(".aio-hist-wrap") && node._aioCloseHist) node._aioCloseHist();
  });
  const onDocClickCloseLoras = (e) => {
    const t = e.target;
    if (!t?.closest?.(".aio-acc-wrap") && !t?.closest?.(".aio-acc-body") && !t?.closest?.(".aio-hist-btn")) {
      root.querySelectorAll(".aio-acc-body.open").forEach((elOpen) => elOpen.classList.remove("open"));
    }
    if (!t?.closest?.(".aio-dsel")) {
      root.querySelectorAll(".aio-dsel.open").forEach((elOpen) => elOpen.classList.remove("open"));
    }
    if (!t?.closest?.(".aio-loras-wrap") && !t?.closest?.(".aio-hist-btn")) {
      if (node._aioCloseLoras) node._aioCloseLoras();
    }
    if (!t?.closest?.(".aio-hist-wrap") && !t?.closest?.(".aio-hist-more")) {
      if (node._aioCloseHist) node._aioCloseHist();
    }
  };
  document.addEventListener("pointerdown", onDocClickCloseLoras, true);

  const cleanupPanPassthrough = installPanPassthrough(root);
  const widget = node.addDOMWidget("aio_studio_ui", "aio_studio", root, {
    getValue: () => readState(node),
    setValue: () => {},
    getMinHeight: () => 366,
    serialize: false,
  });
  widget.computeSize = () => new Array(1160, 366);
  widget.computeLayoutSize = () => ({ minHeight: 366, minWidth: 1160 });

  node.onResize = (size) => {
    if (size[0] < 1180) size[0] = 1180;
    if (size[1] < 380) size[1] = 380;

    const nextH = Math.round(size[1]);

    if (Math.abs(nextH - curNodeH) > 2) {
      curNodeH = nextH;

      const targetRootH = Math.round((curNodeH - 14) / 0.67);

      if (node._aioRootEl && Math.abs(targetRootH - lastAppliedH) > 2) {
        lastAppliedH = targetRootH;
        node._aioRootEl.style.height = targetRootH + "px";
      }

      if (node._aioDrawGrid) node._aioDrawGrid();
    }

    positionAioOutputs();
  };
  node.setSize(new Array(1180, 380));
  curNodeH = 380;
  lastAppliedH = 366;

  if (node._aioRootEl) {
    node._aioRootEl.style.height = "608px";
  }

  const syncOrigWidget = () => {
    if (origW) origW.value = JSON.stringify(readState(node));
  };
  node._aioSyncOrig = syncOrigWidget;
  syncOrigWidget();
  node.onConfigure = () => {
    curNodeH = 380;
    lastAppliedH = 366;

    if (node._aioRootEl) {
      node._aioRootEl.style.height = "366px";
    }

    node.setSize(new Array(1180, 380));
    syncOrigWidget();
    positionAioOutputs();
    const cur = readState(node);
    applyNodeTheme(node._aioRootEl, cur);
    if (node._aioRefreshThemeUI) node._aioRefreshThemeUI();
    if (node._aioDrawGrid) node._aioDrawGrid();
    if (node._smpRepaint) node._smpRepaint();
    if (node._aioApplyPreviewImages) {
      node._aioApplyPreviewImages(cur.lastFinImg || null, cur.lastBefImg || null, cur.lastAftImg || null, false);
    }
  };

  let lists = { models: [], clips: [], vaes: [], loras: [], samplers: ["euler"], schedulers: ["simple"] };
  try {
    const res = await api.fetchApi("/aio_studio/api/lists");
    if (res.ok) lists = await res.json();
  } catch {}

  node._aioReloadLists = async () => {
    try {
      const res = await api.fetchApi("/aio_studio/api/lists");
      if (!res.ok) return;
      const fresh = await res.json();
      const cur = readState(node);
      const sels = node._aioRootEl?.querySelectorAll("select.aio-sel");
      if (!sels || sels.length < 8) return;
      const refill = (sel, items, selectedVal) => {
        if (!sel) return;
        sel.innerHTML = "";
        (items || ["None"]).forEach((it) => {
          const o = el("option", null, it);
          o.value = it;
          if (it === selectedVal) o.selected = true;
          sel.appendChild(o);
        });
      };
      const mList = ["None", ...(fresh.models || []).filter((m) => !!cur.isGGUF ? m.toLowerCase().endsWith(".gguf") : !m.toLowerCase().endsWith(".gguf"))];
      const cList = ["None", ...(fresh.clips || []).filter((c) => !!cur.isClipGGUF ? c.toLowerCase().endsWith(".gguf") : !c.toLowerCase().endsWith(".gguf"))];
      const vList = ["None", "Baked / Auto", ...(fresh.vaes || [])];
      const lList = ["None", ...(fresh.loras || [])];
      refill(sels[0], mList, cur.model || "None");
      refill(sels[1], cList, cur.clip || "None");
      refill(sels[2], vList, cur.vae || "None");
      refill(sels[3], lList, cur.turboLora || "None");
      if (node._aioRenderLoras) node._aioRenderLoras(fresh.loras || []);
      if (node._aioSvrModelSel) refill(node._aioSvrModelSel, ["Auto / None", ...(fresh.models || [])], cur.svrModel || "Auto / None");
      if (node._aioSvrVaeSel) refill(node._aioSvrVaeSel, ["Auto / None", ...(fresh.vaes || [])], cur.svrVae || "Auto / None");
    } catch {}
  };

  const st = readState(node);

  const header = el("div", "aio-header");
  const logoSlot = el("div", "aio-logo-slot");
  const logoBox = el("div", "aio-logo-box");
  logoBox.id = "aio-logo-container";
  const logoImg = document.createElement("img");
  logoImg.src = new URL("./logo.png", import.meta.url).href;
  logoImg.alt = "MossImage(AIO)";
  logoBox.appendChild(logoImg);
  const brandTitle = el("div", "aio-brand-title");
  brandTitle.append(
    el("span", null, "Mexican Cat"),
    el("span", "aio-brand-badge", "MOSS IMAGE")
  );
  logoSlot.append(logoBox, brandTitle);

  const headerRight = el("div", "aio-acc-wrap");
  const hdrThemeBtn = el("button", "aio-btn", "⚙");
  hdrThemeBtn.title = "Настройки цветовой палитры и акцента";
  hdrThemeBtn.style.cssText = "padding:6px 10px;font-size:14px;line-height:1;";

  const hdrThemeBody = el("div", "aio-acc-body");
  hdrThemeBody.style.cssText = "left:auto;right:0;top:calc(100% + 6px);width:312px;z-index:160;";

  const langLbl = bindText(node, el("div", "aio-lbl"), "language");
  const langRow = el("div", "aio-grid3");
  const langDefs = [
    { code: "ru", label: "🇷🇺 Русский" },
    { code: "en", label: "🇺🇸 English" },
    { code: "zh", label: "🇨🇳 中文" },
  ];
  const langBtns = [];
  const updateLangBtns = (curLang) => {
    langBtns.forEach((b) => {
      const active = b.dataset.lang === curLang;
      b.style.borderColor = active ? "var(--aio-acc)" : "";
      b.style.background = active ? "rgba(var(--aio-acc-rgb),.22)" : "";
      b.style.color = active ? "#fff" : "";
    });
  };
  langDefs.forEach((ld) => {
    const b = el("button", "aio-btn", ld.label);
    b.dataset.lang = ld.code;
    b.style.padding = "4px 6px";
    b.style.fontSize = "10.5px";
    b.onclick = () => {
      writeState(node, { lang: ld.code });
      updateLangBtns(ld.code);
      if (node._aioI18nNodes) node._aioI18nNodes.forEach((fn) => fn());
    };
    langBtns.push(b);
    langRow.appendChild(b);
  });
  updateLangBtns(st.lang || "ru");

  const themeLbl = bindText(node, el("div", "aio-lbl"), "palette");
  const themeRow = el("div", "aio-row");
  themeRow.style.justifyContent = "space-between";

  const themeKeys = Object.keys(AIO_THEMES);
  const themeSel = el("select", "aio-sel");
  themeSel.style.width = "136px";
  themeKeys.forEach((k) => {
    const o = el("option", null, AIO_THEMES[k].label);
    o.value = k;
    if (k === (st.themeStyle || "obsidian")) o.selected = true;
    themeSel.appendChild(o);
  });

  const swatchBox = el("div", "aio-row");
  swatchBox.style.gap = "4px";
  const presets = ["#4e5968", "#f66744", "#BE2C55", "#4E7A66", "#50E8F4", "#D49B4B"];
  const swatchEls = [];

  const updateActiveColor = (hexCol) => {
    writeState(node, { accentColor: hexCol });
    applyNodeTheme(node._aioRootEl, readState(node));
    if (node._aioDrawGrid) node._aioDrawGrid();
    swatchEls.forEach((sw) => sw.classList.toggle("active", sw.dataset.col.toLowerCase() === hexCol.toLowerCase()));
    if (node._smpRepaint) node._smpRepaint();
  };

  themeSel.onchange = () => {
    const k = themeSel.value;
    const defAcc = AIO_THEMES[k]?.acc || "#f66744";
    colorInp.value = defAcc;
    writeState(node, { themeStyle: k, accentColor: defAcc });
    applyNodeTheme(node._aioRootEl, readState(node));
    if (node._aioDrawGrid) node._aioDrawGrid();
    swatchEls.forEach((sw) => sw.classList.toggle("active", sw.dataset.col.toLowerCase() === defAcc.toLowerCase()));
    if (node._smpRepaint) node._smpRepaint();
  };

  presets.forEach((c) => {
    const sw = el("div", "aio-swatch" + ((st.accentColor || "#f66744").toLowerCase() === c.toLowerCase() ? " active" : ""));
    sw.style.background = c;
    sw.dataset.col = c;
    sw.title = c;
    sw.onclick = () => {
      colorInp.value = c;
      updateActiveColor(c);
    };
    swatchEls.push(sw);
    swatchBox.appendChild(sw);
  });

  const colorInp = document.createElement("input");
  colorInp.type = "color";
  colorInp.value = st.accentColor || "#f66744";
  colorInp.title = "Свой произвольный акцент";
  colorInp.style.cssText = "width:18px;height:18px;padding:0;border:none;background:transparent;cursor:pointer;";
  colorInp.oninput = () => updateActiveColor(colorInp.value);

  swatchBox.appendChild(colorInp);
  themeRow.append(themeSel, swatchBox);
  hdrThemeBody.append(langLbl, langRow, themeLbl, themeRow);

  node._aioRefreshThemeUI = () => {
    const cur = readState(node);
    themeSel.value = cur.themeStyle || "obsidian";
    const curAcc = cur.accentColor || (AIO_THEMES[themeSel.value]?.acc || "#f66744");
    colorInp.value = curAcc;
    swatchEls.forEach((sw) => sw.classList.toggle("active", sw.dataset.col.toLowerCase() === curAcc.toLowerCase()));
  };

  hdrThemeBtn.onclick = (e) => {
    e.stopPropagation();
    const wasOpen = hdrThemeBody.classList.contains("open");
    document.querySelectorAll(".aio-acc-body.open").forEach((elOpen) => elOpen.classList.remove("open"));
    hdrThemeBody.classList.toggle("open", !wasOpen);
  };
  hdrThemeBody.onclick = (e) => e.stopPropagation();

  headerRight.append(hdrThemeBtn, hdrThemeBody);
  header.append(logoSlot, headerRight);
  applyNodeTheme(root, readState(node));

  const mainWrap = el("div", "aio-main");
  const top = el("div", "aio-top");
  top.append(buildCol1(node, st, lists), buildCol2(node, st, lists), buildCol3(node, st, lists), buildCol4(node, st));
  mainWrap.append(header, top);
  root.append(mainWrap, buildCol6(node, st));

  let lastPreviewUrl = null;
  const onBPreview = (e) => {
    if (!e?.detail || !node._aioLivePrev) return;
    if (lastPreviewUrl) URL.revokeObjectURL(lastPreviewUrl);
    lastPreviewUrl = URL.createObjectURL(e.detail);
    showImgIn(node._aioLivePrev, lastPreviewUrl);
  };
  const onExecError = (e) => {
    const det = e?.detail || {};
    if (det.node_id != null && String(det.node_id) !== String(node.id)) return;
    const errText = det.exception_message || det.message || "Execution error";
    aioNotify(node, errText, "error");
  };
  const handleNodeOutput = (out) => {
    if (!out) return;
    const finList = Array.isArray(out.images) ? out.images.filter((x) => x && x.filename) : [];
    const befList = Array.isArray(out.aio_before) ? out.aio_before.filter((x) => x && x.filename) : [];
    const aftList = Array.isArray(out.aio_after) ? out.aio_after.filter((x) => x && x.filename) : [];
    const fin = finList[0] || null;
    const bef = befList[0] || null;
    const aft = aftList[0] || null;
    const usedSeed = Array.isArray(out.aio_seed) ? out.aio_seed.at(0) : null;

    const cur = readState(node);
    const prevHist = Array.isArray(cur.genHistory) ? cur.genHistory : [];
    const isDup = fin && prevHist.length > 0 && (prevHist[0].fin?.filename === fin.filename);
    const nextGenHist = (fin && !isDup)
      ? [{ fin, bef, aft, finList, befList, aftList, seed: usedSeed ?? cur.seed, ts: Date.now() }, ...prevHist].slice(0, 10)
      : prevHist;

    writeState(node, {
      lastFinImg: fin,
      lastBefImg: bef,
      lastAftImg: aft,
      batchFinImgs: finList,
      batchBefImgs: befList,
      batchAftImgs: aftList,
      batchIdx: 0,
      genHistory: nextGenHist,
    });
    applyBatchView(finList, befList, aftList, 0, true);
    if (node._aioRenderGenHist) node._aioRenderGenHist();
    if (usedSeed != null && node._aioPushSeed) node._aioPushSeed(usedSeed);
  };
  const onApiExecuted = (e) => {
    const det = e?.detail || {};
    if (det.node != null && String(det.node) !== String(node.id)) return;
    if (det.output) handleNodeOutput(det.output);
  };
  api.addEventListener("b_preview", onBPreview);
  api.addEventListener("execution_error", onExecError);
  api.addEventListener("executed", onApiExecuted);

  const prevOnRemoved = node.onRemoved;

  node.onRemoved = function () {
    try {
      if (prevOnRemoved) {
        prevOnRemoved.apply(this, arguments);
      }
    } finally {
      if (cleanupPanPassthrough) {
        cleanupPanPassthrough();
      }
      document.removeEventListener("pointerdown", onDocClickCloseLoras, true);
      api.removeEventListener("b_preview", onBPreview);
      api.removeEventListener("execution_error", onExecError);
      api.removeEventListener("executed", onApiExecuted);

      if (node._aioExecStartFn) {
        api.removeEventListener("execution_start", node._aioExecStartFn);
      }

      if (node._aioProgressFn) {
        api.removeEventListener("progress", node._aioProgressFn);
      }

      if (lastPreviewUrl) {
        URL.revokeObjectURL(lastPreviewUrl);
        lastPreviewUrl = null;
      }

      clearTimeout(node._aioToastTimer);
      closeAllInfoPops();
      SESSION_IMGS.delete(node.id);
      SMP.removeNode(node);
    }
  };
  const applyPreviewImages = (fin, bef, aft, saveToState = false) => {
    const setDimFromUrl = (url, tagEl) => {
      if (!url || !tagEl) return;
      const probe = new Image();
      probe.onload = () => { tagEl.textContent = probe.naturalWidth + " × " + probe.naturalHeight; };
      probe.src = url;
    };

    if (fin && fin.filename) {
      node._aioLastImgInfo = fin;
      const u = imgUrl(fin);
      showImgIn(node._aioSavePrev, u);
      showImgIn(node._aioLivePrev, u);
      setDimFromUrl(u, node._aioSaveDim);
    }
    if (bef && bef.filename && node._aioBeforeEl) {
      node._aioBeforeImgInfo = bef;
      const bu = imgUrl(bef);
      node._aioBeforeEl.style.backgroundImage = "url('" + bu + "')";
      node._aioBeforeEl.style.backgroundSize = "contain";
      node._aioBeforeEl.style.backgroundPosition = "center";
      node._aioBeforeEl.style.backgroundRepeat = "no-repeat";
      setDimFromUrl(bu, node._aioDimBef);
    }
    if (aft && aft.filename && node._aioAfterEl) {
      const au = imgUrl(aft);
      node._aioAfterEl.style.backgroundImage = "url('" + au + "')";
      node._aioAfterEl.style.backgroundSize = "contain";
      node._aioAfterEl.style.backgroundPosition = "center";
      node._aioAfterEl.style.backgroundRepeat = "no-repeat";
      setDimFromUrl(au, node._aioDimAft);
    }
    if (saveToState) {
      const cur = readState(node);
      SESSION_IMGS.set(node.id, {
        fin: fin || null,
        bef: bef || null,
        aft: aft || null,
        finList: cur.batchFinImgs || [],
        befList: cur.batchBefImgs || [],
        aftList: cur.batchAftImgs || [],
        idx: cur.batchIdx || 0,
      });
    }
  };

  const applyBatchView = (finList, befList, aftList, idx = 0, saveToState = false) => {
    const fArr = Array.isArray(finList) ? finList.filter((x) => x && x.filename) : [];
    const bArr = Array.isArray(befList) ? befList.filter((x) => x && x.filename) : [];
    const aArr = Array.isArray(aftList) ? aftList.filter((x) => x && x.filename) : [];
    const total = fArr.length;
    const safeIdx = total > 0 ? ((idx % total) + total) % total : 0;

    if (node._aioBatchNav && node._aioBatchIdxLbl) {
      if (total > 1) {
        node._aioBatchNav.style.display = "flex";
        node._aioBatchIdxLbl.textContent = `${safeIdx + 1} / ${total}`;
      } else {
        node._aioBatchNav.style.display = "none";
      }
    }

    const fin = fArr[safeIdx] || null;
    const bef = bArr[safeIdx] || bArr[0] || null;
    const aft = aArr[safeIdx] || aArr[0] || null;
    applyPreviewImages(fin, bef, aft, saveToState);
  };
  node._aioApplyBatchView = applyBatchView;

  node._aioSelectBatchIdx = (val, isDelta = false) => {
    const cur = readState(node);
    const fArr = Array.isArray(cur.batchFinImgs) && cur.batchFinImgs.length ? cur.batchFinImgs : (cur.lastFinImg ? [cur.lastFinImg] : []);
    if (fArr.length <= 1) return;
    const nextIdx = isDelta ? ((Number(cur.batchIdx) || 0) + val + fArr.length) % fArr.length : val;
    writeState(node, {
      batchIdx: nextIdx,
      lastFinImg: fArr[nextIdx] || null,
      lastBefImg: (cur.batchBefImgs && cur.batchBefImgs[nextIdx]) || cur.lastBefImg || null,
      lastAftImg: (cur.batchAftImgs && cur.batchAftImgs[nextIdx]) || cur.lastAftImg || null,
    });
    applyBatchView(fArr, cur.batchBefImgs || [], cur.batchAftImgs || [], nextIdx, true);
  };

  node._aioApplyPreviewImages = (fin, bef, aft, saveToState = false) => {
    const cur = readState(node);
    const fList = Array.isArray(cur.batchFinImgs) && cur.batchFinImgs.length ? cur.batchFinImgs : (fin ? [fin] : []);
    const bList = Array.isArray(cur.batchBefImgs) && cur.batchBefImgs.length ? cur.batchBefImgs : (bef ? [bef] : []);
    const aList = Array.isArray(cur.batchAftImgs) && cur.batchAftImgs.length ? cur.batchAftImgs : (aft ? [aft] : []);
    applyBatchView(fList, bList, aList, cur.batchIdx || 0, saveToState);
  };

  const savedSt = readState(node);
  const sess = SESSION_IMGS.get(node.id);
  const initFinList = sess?.finList?.length ? sess.finList : (savedSt.batchFinImgs?.length ? savedSt.batchFinImgs : (savedSt.lastFinImg ? [savedSt.lastFinImg] : []));
  const initBefList = sess?.befList?.length ? sess.befList : (savedSt.batchBefImgs?.length ? savedSt.batchBefImgs : (savedSt.lastBefImg ? [savedSt.lastBefImg] : []));
  const initAftList = sess?.aftList?.length ? sess.aftList : (savedSt.batchAftImgs?.length ? savedSt.batchAftImgs : (savedSt.lastAftImg ? [savedSt.lastAftImg] : []));
  const initIdx = sess?.idx ?? savedSt.batchIdx ?? 0;
  applyBatchView(initFinList, initBefList, initAftList, initIdx, false);
  node.onExecuted = (out) => {
    handleNodeOutput(out);
  };
}

app.registerExtension({
  name: "MexicanCatStudio.MossImageAIO",
  refreshComboInNodes() {
    for (const n of app.graph?._nodes || []) {
      if ((n.type === NODE_NAME || n.comfyClass === NODE_NAME) && typeof n._aioReloadLists === "function") {
        n._aioReloadLists();
      }
    }
  },
  beforeRegisterNodeDef(nodeType, nodeData) {
    if (nodeData?.name !== NODE_NAME) return;
    const LG = window.LiteGraph || {};
    nodeType.title_mode = LG.NO_TITLE != null ? LG.NO_TITLE : 1;
  },
  nodeCreated(node) {
    if (node.type !== NODE_NAME && node.comfyClass !== NODE_NAME) return;
    setupStudioNode(node);
  },
});
