// Doraemon 定制：首页世界地图点亮卡（真实国家轮廓 + 有节点国家整块
// 高亮 + 地区呼吸发光点；悬停国家/发光点时左下角显示国家与节点数）。
// 轮廓数据见 worldLandPath.ts / worldCountryPaths.ts（world-atlas）。
// Doraemon 定制 v1.0.30：国家路径/节点点不设 tabIndex——tabIndex=-1 仍可被
// 点击聚焦，浏览器按国家包围盒画矩形 focus 蓝框（美国横跨整图）；保留
// focusable="false"，CSS 再兜底 outline:none。
// v1.0.38：国家/节点点加原生 <title> tips，鼠标停留时在光标旁显示
// 国家名与节点数（用户指定用原生 tips，不做自绘跟随弹层）。
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { HomeNodeSummary } from "@/services/wsStore";
import { aggregateWorldMapRegions, BEIJING_STAR, countryDisplayName, countryEnglishName, hasWorldMapCoords, nearestWorldMapRegion, starPoints, type WorldMapRegion } from "@/utils/worldMap";
import { getCountryCodeFromRegion } from "@/utils/geo";
import { WORLD_ALL_COUNTRY_PATHS } from "./worldAllCountryPaths";
import { WORLD_COUNTRY_PATHS } from "./worldCountryPaths";
import { WORLD_LAND_PATH } from "./worldLandPath";

// Doraemon 定制 v1.0.30 追加：memo 挡住实时数据每 2s 的整图重渲染——
// 地图只关心每台节点的地区+在线状态，网速/流量变化不重绘 173 条国家
// 路径与呼吸光晕（此前父级每次推送都整图 diff，用户对卡顿敏感）。
function worldMapPropsEqual(
  prev: { nodes: HomeNodeSummary[]; selectedRegion?: string; onSelectRegion?: (code: string) => void; groupFilterKey?: string },
  next: { nodes: HomeNodeSummary[]; selectedRegion?: string; onSelectRegion?: (code: string) => void; groupFilterKey?: string },
) {
  if (prev.selectedRegion !== next.selectedRegion || prev.onSelectRegion !== next.onSelectRegion || prev.groupFilterKey !== next.groupFilterKey) return false;
  if (prev.nodes.length !== next.nodes.length) return false;
  return prev.nodes.every((node, i) => node.region === next.nodes[i].region && node.online === next.nodes[i].online);
}

export const WorldMapCard = memo(function WorldMapCard({
  nodes,
  selectedRegion,
  onSelectRegion,
  groupFilterKey,
}: {
  nodes: HomeNodeSummary[];
  // Doraemon 定制：点国家联动地区筛选（再点同一国家取消），与地区胶囊同一状态。
  selectedRegion?: string;
  onSelectRegion?: (code: string) => void;
  // v1.0.31 第六轮：分组筛选生效时，地图点选会把分组切回全部；此时
  // 鼠标单击延迟一拍再筛选，双击缩放能取消掉，不再误重置分组。
  // v1.0.36 第十轮：传分组名而非布尔——待定筛选期间从分组 A 切到
  // 分组 B 时布尔不变，旧筛选仍会落地把分组重置为全部。
  groupFilterKey?: string;
}) {
  const groupFilterActive = !!groupFilterKey && groupFilterKey !== "__all__";
  const regions = useMemo(() => aggregateWorldMapRegions(nodes), [nodes]);
  const lit = regions.filter((r) => r.state === "online").length;
  // Doraemon 定制 v1.0.30 追加：无坐标/无地区节点在地区胶囊里归 UN 一桶，
  // 标题 regions 计数把这一桶算上，与胶囊个数对得上（此前少算）。
  const regionCount = regions.length + (nodes.some((n) => !hasWorldMapCoords(getCountryCodeFromRegion(n.region))) ? 1 : 0);
  // Doraemon 定制：当前悬停的地区，左下角信息块与发光点放大共用。
  const [hoveredCode, setHoveredCode] = useState<string | null>(null);
  // v1.0.42 性能：地图滚出视口时暂停光晕呼吸动画（12 个 SVG halo 无限
  // transform/opacity 动画在屏外仍占合成）；滚回恢复，视觉不变。
  const cardRef = useRef<HTMLElement | null>(null);
  const [mapVisible, setMapVisible] = useState(true);
  useEffect(() => {
    const el = cardRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((entries) => setMapVisible(entries[0]?.isIntersecting ?? true));
    io.observe(el);
    return () => io.disconnect();
  }, []);
  // Doraemon 定制 v1.0.30 第三轮：悬停值用 ref 守卫——mousemove 在同一
  // 国家内连续触发时不再反复 setState 整图重渲染（173 条路径 diff）。
  const hoveredCodeRef = useRef<string | null>(null);
  const updateHovered = useCallback((code: string | null) => {
    if (hoveredCodeRef.current === code) return;
    hoveredCodeRef.current = code;
    setHoveredCode(code);
  }, []);
  // v1.0.31 第六轮：分组筛选时鼠标单击延迟 280ms 再切地区——双击缩放
  // 的前两次 click 此前会先选中国家并把分组重置为全部，缩放完分组没了。
  // 无分组筛选时双击两次 toggle 净无变化，单击保持即时不延迟；触摸
  // 点按不延迟。
  // v1.0.32 第七轮：待定筛选记下调度时的选中地区/分组状态——280ms 内
  // 用户改点地区胶囊/分组标签（外部状态变化）时取消待定，地图的延迟
  // 筛选不再反过来覆盖用户后来的操作。
  const pendingToggleRef = useRef<{ timer: number; target: string; baseSelected?: string; baseGroup?: string } | null>(null);
  const cancelPendingToggle = useCallback(() => {
    if (pendingToggleRef.current) {
      window.clearTimeout(pendingToggleRef.current.timer);
      pendingToggleRef.current = null;
    }
  }, []);
  useEffect(() => cancelPendingToggle, [cancelPendingToggle]);
  useEffect(() => {
    const pending = pendingToggleRef.current;
    if (pending && (selectedRegion !== pending.baseSelected || groupFilterKey !== pending.baseGroup)) {
      cancelPendingToggle();
    }
  }, [selectedRegion, groupFilterKey, cancelPendingToggle]);
  // v1.0.33 第九轮：带修饰键的点击不筛选——Mac Ctrl+点按是右键菜单、
  // Cmd/Alt+点按是系统手势、Shift+双击是缩小地图，此前这些点击都会
  // 先把地区筛选开关一次（Shift+双击缩小完筛选还闪一下）。
  const isModifiedClick = (event: React.MouseEvent) =>
    event.ctrlKey || event.metaKey || event.altKey || event.shiftKey;
  const toggleRegion = useCallback((code: string, event?: React.MouseEvent, immediate = false) => {
    if (event && isModifiedClick(event)) return;
    updateHovered(code);
    const target = selectedRegion === code ? "__all__" : code;
    // v1.0.32 第七轮：键盘回车/空格即时筛选——此前无 event 被当鼠标
    // 单击，分组筛选时也要等 280ms 才生效，手感像没按上。
    // v1.0.36 第十轮：触摸/笔点按也即时筛选——此前按设备能力
    // (hover:hover and pointer:fine) 判定，触屏笔记本上手指点按被
    // 当鼠标单击延迟 280ms；click 事件本身带 pointerType，按它判定。
    const pointerType = (event as React.PointerEvent | undefined)?.pointerType;
    const isMouse = !immediate && (pointerType
      ? pointerType === "mouse"
      : !!event && window.matchMedia("(hover: hover) and (pointer: fine)").matches);
    if (!groupFilterActive || !isMouse) {
      cancelPendingToggle();
      onSelectRegion?.(target);
      return;
    }
    if (event && event.detail > 1) {
      // 双击的第二下：取消待定筛选，缩放由 onDoubleClick 处理。
      cancelPendingToggle();
      return;
    }
    // v1.0.32 第七轮：280ms 内改点另一个国家直接替换待定目标——此前
    // 先把上一笔立即落地（分组被重置、列表闪一下）再延迟第二笔，
    // 快速连点两个国家会闪两次筛选。
    cancelPendingToggle();
    const timer = window.setTimeout(() => {
      pendingToggleRef.current = null;
      onSelectRegion?.(target);
    }, 280);
    pendingToggleRef.current = { timer, target, baseSelected: selectedRegion, baseGroup: groupFilterKey };
  }, [selectedRegion, onSelectRegion, groupFilterActive, groupFilterKey, updateHovered, cancelPendingToggle]);
  // v1.0.30 第五轮：记下鼠标最后位置——页面滚动/窗口缩放时地图在静止
  // 光标下移动、mousemove 不重发，信息块会停留在旧国家（见下方 scroll 监听）。
  const svgRef = useRef<SVGSVGElement>(null);
  // v1.0.33 第九轮：悬停刷新与鼠标移动共用同一套命中判定（近邻点按
  // 最近圆心、桌面命中圈外扩区让给下方陆地），判定函数依赖缩放状态
  // 定义在后面，这里先放 ref 供 refreshHoveredAt 调用。
  const resolveCodeRef = useRef<(el: Element | null, x: number, y: number) => string | null>(() => null);
  const zoomControlsRef = useRef<HTMLDivElement>(null);
  const lastMouseRef = useRef<{ x: number; y: number } | null>(null);
  // 滚轮缩放/拖动平移后地图在静止光标下移动，mouseEnter/mousemove 不
  // 重发，信息块会停留在旧国家；按光标下实际元素重新判定一次。
  const refreshHoveredAt = useCallback((clientX: number, clientY: number) => {
    const el = document.elementFromPoint(clientX, clientY);
    // v1.0.32 第七轮：只认本图 SVG 内的元素——鼠标已移出地图后页面
    // 滚动/缩放按旧坐标刷新，此前会把悬停信息「复活」在没人指的国家上。
    if (!el || !svgRef.current?.contains(el)) {
      updateHovered(null);
      return;
    }
    updateHovered(resolveCodeRef.current(el, clientX, clientY));
  }, [updateHovered]);
  // v1.0.32 第七轮：键盘聚焦的节点点单独记一份，置顶描边层画蓝色
  // 焦点环（见下方 overlay），不靠重排 DOM 置顶。
  // v1.0.32 第八轮：ref 同步一份供窗口失焦/跨断点/鼠标离开时恢复
  // 焦点信息；聚焦地区节点被删后清掉，不留幽灵焦点环在重现时冒出。
  const [focusedCode, setFocusedCode] = useState<string | null>(null);
  const focusedCodeRef = useRef<string | null>(null);
  const updateFocused = useCallback((code: string | null) => {
    focusedCodeRef.current = code;
    setFocusedCode(code);
  }, []);
  // v1.0.32 第八轮：滚轮/双击缩放后的悬停刷新 rAF 合并——快速滚轮
  // 此前每事件排一个 rAF 逐个 elementFromPoint，卸载后还会 setState；
  // 只保留最后一个，卸载时取消。
  const hoverRefreshRafRef = useRef(0);
  const scheduleHoverRefresh = useCallback((clientX: number, clientY: number) => {
    if (hoverRefreshRafRef.current) cancelAnimationFrame(hoverRefreshRafRef.current);
    hoverRefreshRafRef.current = requestAnimationFrame(() => {
      hoverRefreshRafRef.current = 0;
      refreshHoveredAt(clientX, clientY);
    });
  }, [refreshHoveredAt]);
  useEffect(() => () => {
    if (hoverRefreshRafRef.current) cancelAnimationFrame(hoverRefreshRafRef.current);
  }, []);
  const hovered: WorldMapRegion | undefined = regions.find((r) => r.code === hoveredCode);
  // Doraemon 定制 v1.0.11：没点亮国家悬停也显示国家名（左下角信息块，
  // 不跟随鼠标），淡蓝灰高亮与点亮绿色区分；点击不筛选。
  // v1.0.30 第四轮：港/澳/新只有精细轮廓、不在全部国家层里，未点亮
  // 悬停此前查不到轮廓直接无信息；判定与下方补渲染层一并覆盖。
  const hoveredUnlit = !hovered && hoveredCode && (WORLD_ALL_COUNTRY_PATHS[hoveredCode] || WORLD_COUNTRY_PATHS[hoveredCode])
    ? { code: hoveredCode, name: countryDisplayName(hoveredCode), englishName: countryEnglishName(hoveredCode) }
    : undefined;
  const regionByCode = useMemo(() => new Map(regions.map((r) => [r.code, r])), [regions]);
  // v1.0.33 第九轮：外部改选地区（点地区胶囊）后清掉 stale 悬停信息——
  // 手机点按日本出标题信息、再点胶囊选美国，标题还挂着日本与选中
  // 描边对不上。地图自己点选时悬停与选中同码不清除；取消选中回全部
  // 保留信息（刚点按的国家）；键盘聚焦中的信息不清除。
  const prevSelectedRegionRef = useRef(selectedRegion);
  useEffect(() => {
    const prev = prevSelectedRegionRef.current;
    prevSelectedRegionRef.current = selectedRegion;
    if (prev === selectedRegion || selectedRegion === "__all__") return;
    if (hoveredCode && hoveredCode !== selectedRegion && focusedCodeRef.current !== hoveredCode) {
      updateHovered(null);
    }
  }, [selectedRegion, hoveredCode, updateHovered]);
  // v1.0.32 第八轮：聚焦地区的节点全被删/隐藏时点已卸载、blur 不一定
  // 触发，focusedCode 残留会在该地区日后重现时冒出幽灵焦点环；清掉。
  // v1.0.36 第十轮：鼠标不在地图上时悬停信息一并清掉——此前信息块
  // 变「暂无节点」一直挂着，键盘焦点已丢、没人指着它。
  useEffect(() => {
    if (focusedCode && !regionByCode.has(focusedCode)) {
      updateFocused(null);
      if (hoveredCodeRef.current === focusedCode && !lastMouseRef.current) updateHovered(null);
    }
  }, [focusedCode, regionByCode, updateFocused, updateHovered]);
  // Doraemon 定制：地图自由缩放——按钮 +/−/重置、滚轮、双指捏合、拖动平移；
  // 默认 k=1 完整显示（手机整宽不裁左右），放大后平移范围钳制在地图内不露空。
  const [zoom, setZoom] = useState({ k: 1, x: 0, y: 0 });
  // Doraemon 定制 v1.0.15：手机地图再加高不扁——viewBox 纵向拉到 510，
  // 陆地/国家轮廓 scaleY 拉高（节点国家完整不裁），发光点与北京星
  // 反向缩放保持正圆；桌面仍 395 原比例不变。
  const [isMobileMap, setIsMobileMap] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(max-width: 560px)").matches,
  );
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 560px)");
    const onChange = () => { setIsMobileMap(mq.matches); setZoom({ k: 1, x: 0, y: 0 }); };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  const viewH = isMobileMap ? 510 : 395;
  const stretchY = viewH / 395;
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  // Doraemon 定制 v1.0.30：记录每个指针的按下位置，拖动阈值按累计位移判定
  // （此前按单次 move 位移判定，慢拖每步 <2px 永不触发，松手误选国家）。
  const pointerStartsRef = useRef(new Map<number, { x: number; y: number }>());
  const zoomRef = useRef(zoom);
  useEffect(() => { zoomRef.current = zoom; }, [zoom]);
  // v1.0.31 第六轮：捏合基准带中点——双指边捏边拖时地图跟中点平移
  // （此前只按距离缩放，双指拖动地图纹丝不动）。
  const pinchRef = useRef<{ dist: number; k: number; midX: number; midY: number } | null>(null);
  const dragMovedRef = useRef(false);
  const clampZoom = (k: number, x: number, y: number) => {
    const kk = Math.min(4, Math.max(1, k));
    return {
      k: kk,
      x: Math.min(0, Math.max(1000 - 1000 * kk, x)),
      y: Math.min(0, Math.max(viewH - viewH * kk, y)),
    };
  };
  // 以 viewBox 坐标 fx/fy 为焦点缩放，焦点下的地图点保持不动。
  // v1.0.32 第八轮：缩放（按钮/滚轮/双击）取消待定的延迟筛选——
  // 分组筛选时点国家后 280ms 内改去缩放地图，旧筛选仍会落地重置
  // 分组、列表在手势中途跳一下。
  const zoomAt = (factor: number, fx = 500, fy = viewH / 2) => {
    cancelPendingToggle();
    setZoom((z) => {
      const k = Math.min(4, Math.max(1, z.k * factor));
      const ratio = k / z.k;
      return clampZoom(k, fx - ratio * (fx - z.x), fy - ratio * (fy - z.y));
    });
  };
  // v1.0.32 第八轮：键盘 Tab 聚焦的节点点若在当前缩放视口外（放大
  // 美洲时 Tab 到日本点），焦点环与点全被裁掉、只剩信息块不知焦点
  // 在哪；最小量平移把点带回视口内（鼠标点击聚焦不走这里，不跳图）。
  const ensureRegionVisible = (r: WorldMapRegion) =>
    setZoom((z) => {
      const sx = z.x + z.k * r.x;
      const sy = z.y + z.k * r.y * stretchY;
      const margin = 16;
      let { x, y } = z;
      if (sx < margin) x += margin - sx;
      else if (sx > 1000 - margin) x -= sx - (1000 - margin);
      if (sy < margin) y += margin - sy;
      else if (sy > viewH - margin) y -= sy - (viewH - margin);
      return x === z.x && y === z.y ? z : clampZoom(z.k, x, y);
    });
  // 屏幕坐标转 viewBox 坐标（meet 留边也算准）。
  const toViewBox = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    const ctm = svg?.getScreenCTM();
    if (!svg || !ctm) return { x: 500, y: viewH / 2 };
    const pt = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse());
    return { x: pt.x, y: pt.y };
  };
  // v1.0.33 第九轮：命中判定——目标是节点点时按最近圆心取地区（港/澳、
  // 欧盟/德国等近邻点命中圈互相整颗覆盖，顶层元素会抢走大地区圆点
  // 的点击/悬停）；桌面光标在圆点视觉半径（6 单位）之外、命中圈外扩
  // 区压着邻国陆地时让给下方陆地（光标明明在德国领土却显示荷兰），
  // 手机命中圈是触摸目标不让（点按瞄准误差大，让给陆地小地区点不中）。
  const resolveCodeAt = (target: Element | null, clientX: number, clientY: number): string | null => {
    const codeEl = target?.closest?.("[data-map-code]");
    const code = codeEl?.getAttribute("data-map-code") ?? null;
    if (!code || !codeEl?.classList.contains("world-map-point")) return code;
    const vb = toViewBox(clientX, clientY);
    const nearest = nearestWorldMapRegion(regions, vb.x, vb.y, zoom, stretchY, isMobileMap ? 20 : 8.5);
    if (!nearest) return code;
    if (!isMobileMap && nearest.distance > 6) {
      for (const el of document.elementsFromPoint(clientX, clientY)) {
        if (!svgRef.current?.contains(el)) continue;
        const pathCode = el.closest?.("path[data-map-code]")?.getAttribute("data-map-code");
        if (pathCode) return pathCode;
      }
    }
    return nearest.region.code;
  };
  // 渲染期不写 ref，提交后同步给 refreshHoveredAt（滚轮/滚动刷新都在
  // 提交之后触发，拿到的始终是最新一帧的判定函数）。
  useEffect(() => { resolveCodeRef.current = resolveCodeAt; });
  // 滚轮缩放要阻止页面滚动，React onWheel 是 passive，必须原生非 passive 监听。
  // Doraemon 定制 v1.0.30：已到缩放上下限（或横向滚轮 deltaY=0）时不拦截，
  // 页面可正常滚过地图（此前 k=1 向下滚被吞，鼠标停在地图上滚不动页面）；
  // 依赖 viewH，跨手机/桌面断点后焦点与钳制不再用旧高度。
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    // v1.0.32 第七轮：缩放按钮在 SVG 外，此前鼠标停按钮上滚轮会滚
    // 页面、触控板捏合会缩放整页，与停在地图上行为不一致；同一
    // 处理器一并挂到按钮容器（按钮上以地图中心为缩放焦点）。
    const controls = zoomControlsRef.current;
    const onWheel = (event: WheelEvent) => {
      if (event.deltaY === 0) return;
      // Doraemon 定制 v1.0.30 追加：缩放倍数按滚轮量走——触控板捏合
      // (ctrl+wheel)小步多发、Firefox 按行计 deltaY，此前一律 1.15/事件
      // 会一下冲到上限；普通滚轮 100px ≈ 1.17 与原手感接近。
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 400 : 1;
      // v1.0.31 第六轮：单事件倍数封顶——Ctrl+鼠标滚轮 deltaY=100 此前
      // 一步放大 2.7 倍冲到上限，快速滚轮同样过冲；封顶 1.5 倍/事件，
      // 触控板捏合小步多发不受影响。
      const factor = Math.min(1.5, Math.max(1 / 1.5, Math.exp(-event.deltaY * unit * (event.ctrlKey ? 0.01 : 0.0016))));
      const targetK = Math.min(4, Math.max(1, zoomRef.current.k * factor));
      if (targetK === zoomRef.current.k) {
        // v1.0.30 第四轮：触控板捏合(ctrl+wheel)到缩放上下限也要拦截，
        // 否则浏览器接管成整页缩放；普通滚轮到限仍放行滚页面。
        // v1.0.32 第八轮：捏合到限也是缩放意图，同样取消待定筛选。
        if (event.ctrlKey) { event.preventDefault(); cancelPendingToggle(); }
        return;
      }
      event.preventDefault();
      const focal = event.currentTarget === svg
        ? toViewBox(event.clientX, event.clientY)
        : { x: 500, y: viewH / 2 };
      zoomAt(factor, focal.x, focal.y);
      // 缩放渲染后按静止光标位置刷新悬停国家（见 refreshHoveredAt）。
      scheduleHoverRefresh(event.clientX, event.clientY);
    };
    svg.addEventListener("wheel", onWheel, { passive: false });
    controls?.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      svg.removeEventListener("wheel", onWheel);
      controls?.removeEventListener("wheel", onWheel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewH]);
  // v1.0.30 第五轮：指针已释放/取消的竞态下 setPointerCapture 会抛
  // NotFoundError，捕获失败只影响该指针的后续 move，不该中断手势处理。
  const capturePointer = (el: SVGSVGElement, pointerId: number) => {
    try {
      if (!el.hasPointerCapture(pointerId)) el.setPointerCapture(pointerId);
    } catch {
      // 指针已不活跃，忽略。
    }
  };
  const onPointerDown = (event: React.PointerEvent<SVGSVGElement>) => {
    // 右键/中键不参与拖动与选中。
    if (event.pointerType === "mouse" && event.button !== 0) return;
    // v1.0.32 第八轮：新一次按下（拖动/捏合/改点别处）取消待定的
    // 延迟筛选，旧筛选不在手势中途落地；本次点击的筛选在 click
    // 时重新调度，不受影响。
    cancelPendingToggle();
    if (pointersRef.current.size === 0) dragMovedRef.current = false;
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    pointerStartsRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointersRef.current.size === 2) {
      const [a, b] = [...pointersRef.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      pinchRef.current = dist > 0 ? { dist, k: zoom.k, midX: (a.x + b.x) / 2, midY: (a.y + b.y) / 2 } : null;
      // 双指手势松手不触发国家选中。
      dragMovedRef.current = true;
      // v1.0.30 第五轮：双指都 capture——此前只 capture 第二指，第一指
      // 移出 SVG 后收不到 move，捏合会卡住/跳变。
      for (const pointerId of pointersRef.current.keys()) {
        capturePointer(event.currentTarget, pointerId);
      }
    } else if (pointersRef.current.size > 2) {
      pinchRef.current = null;
      dragMovedRef.current = true;
    }
    // 单指/鼠标不立即 capture：否则 click 被重定向到 svg，点国家联动不触发；
    // 拖动超阈值时在 move 里再 capture。
  };
  const onPointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    const prev = pointersRef.current.get(event.pointerId);
    if (!prev) return;
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointersRef.current.size === 2 && pinchRef.current && pinchRef.current.dist > 0) {
      // 双指捏合：距离比决定缩放倍数，中点为焦点；中点移动量按
      // ratio 折算叠加平移，中点下的地图点始终跟住中点（边捏边拖）。
      const [a, b] = [...pointersRef.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const midX = (a.x + b.x) / 2;
      const midY = (a.y + b.y) / 2;
      const focal = toViewBox(midX, midY);
      const ctm = event.currentTarget.getScreenCTM();
      const scale = ctm && ctm.a !== 0 ? 1 / ctm.a : 1000 / event.currentTarget.getBoundingClientRect().width;
      const panX = (midX - pinchRef.current.midX) * scale;
      const panY = (midY - pinchRef.current.midY) * scale;
      pinchRef.current = { ...pinchRef.current, midX, midY };
      const targetK = pinchRef.current.k * (dist / pinchRef.current.dist);
      setZoom((z) => {
        const ratio = Math.min(4, Math.max(1, targetK)) / z.k;
        return clampZoom(
          z.k * ratio,
          focal.x - ratio * (focal.x - z.x) + ratio * panX,
          focal.y - ratio * (focal.y - z.y) + ratio * panY,
        );
      });
      dragMovedRef.current = true;
      return;
    }
    if (pointersRef.current.size === 1) {
      // 累计位移超 6px 才算拖动：k=1 时拖过国家松手也不误选，
      // 慢拖（每步小位移）同样能触发；未超阈值不平移，点击照常。
      const start = pointerStartsRef.current.get(event.pointerId);
      const wasMoved = dragMovedRef.current;
      // v1.0.33 第九轮：触摸/笔的点按抖动比鼠标大，阈值放宽到 10px——
      // 此前统一 6px，手机点按小地区手指稍晃就被判拖动、click 被吞
      // 选不中；鼠标保持 6px 慢拖判定不变。
      const dragThreshold = event.pointerType === "mouse" ? 6 : 10;
      if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > dragThreshold) {
        dragMovedRef.current = true;
        capturePointer(event.currentTarget, event.pointerId);
      }
      if (dragMovedRef.current && zoom.k > 1) {
        // 单指/鼠标拖动平移（屏幕像素换算 viewBox 单位）。
        // 用 CTM 实际比例换算（meet 留边时 rect 宽不等于地图宽），拖动 1:1 跟手。
        const ctm = event.currentTarget.getScreenCTM();
        const scale = ctm && ctm.a !== 0 ? 1 / ctm.a : 1000 / event.currentTarget.getBoundingClientRect().width;
        // v1.0.30 第四轮：跨过 6px 阈值的第一步按累计位移平移，
        // 此前只算单步、地图全程滞后手指/鼠标约 6px 不跟手。
        const base = !wasMoved && start ? start : prev;
        const dx = (event.clientX - base.x) * scale;
        const dy = (event.clientY - base.y) * scale;
        setZoom((z) => clampZoom(z.k, z.x + dx, z.y + dy));
      }
    }
  };
  const endPointerById = (pointerId: number) => {
    pointersRef.current.delete(pointerId);
    pointerStartsRef.current.delete(pointerId);
    if (pointersRef.current.size === 2) {
      // 三指抬起一指后按剩余两指重建捏合基准，避免沿用旧基准跳变。
      const [a, b] = [...pointersRef.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      pinchRef.current = dist > 0 ? { dist, k: zoomRef.current.k, midX: (a.x + b.x) / 2, midY: (a.y + b.y) / 2 } : null;
    } else if (pointersRef.current.size < 2) {
      pinchRef.current = null;
      // 捏合后剩一指继续拖：起点重置到当前位置，不按旧起点误判。
      const [remaining] = [...pointersRef.current.entries()];
      if (remaining) pointerStartsRef.current.set(remaining[0], remaining[1]);
    }
  };
  // v1.0.30 第四轮：跨手机/桌面断点（旋转/改窗口宽）缩放已重置，
  // 悬停与指针状态同步清掉，不残留旧国家信息或半截拖动。
  // v1.0.32 第八轮：键盘焦点还在节点点上时恢复其信息，不清成空白。
  useEffect(() => {
    pointersRef.current.clear();
    pointerStartsRef.current.clear();
    pinchRef.current = null;
    dragMovedRef.current = false;
    updateHovered(focusedCodeRef.current);
  }, [isMobileMap, updateHovered]);
  const endPointer = (event: React.PointerEvent<SVGSVGElement>) => {
    endPointerById(event.pointerId);
    // 鼠标拖动平移松手后光标静止，悬停国家按当前位置刷新（触摸不刷，
    // 免得点按信息被手指落点覆盖）。
    if (event.pointerType === "mouse" && dragMovedRef.current) {
      refreshHoveredAt(event.clientX, event.clientY);
    }
  };
  // Doraemon 定制 v1.0.30 追加：指针在地图外松手（未 capture 的单指/鼠标
  // 小拖移出 SVG）时 SVG 收不到 pointerup，pointersRef 残留旧指针——下一次
  // 按下会被误判成双指捏合、click 被吞。window 上兜底清理。
  useEffect(() => {
    const onWindowEnd = (event: PointerEvent) => {
      if (pointersRef.current.has(event.pointerId)) endPointerById(event.pointerId);
    };
    // v1.0.30 第四轮：窗口失焦（切应用/拖出浏览器松手）时指针与悬停
    // 一并清掉，否则旧指针残留、下次按下误判捏合，信息块也一直挂着。
    const onBlur = () => {
      pointersRef.current.clear();
      pointerStartsRef.current.clear();
      pinchRef.current = null;
      dragMovedRef.current = false;
      updateHovered(null);
    };
    // v1.0.32 第八轮：切回窗口时键盘焦点仍在节点点上（DOM 焦点没丢），
    // 恢复其信息块；此前失焦清掉后回焦只剩焦点环、信息一直空白。
    const onFocus = () => {
      if (focusedCodeRef.current) updateHovered(focusedCodeRef.current);
    };
    // v1.0.30 第五轮：页面滚动/窗口缩放后地图在静止光标下移动，
    // mousemove 不重发，悬停信息停留在旧国家；按最后鼠标位置刷新一次
    // （rAF 节流）。只在真鼠标设备上做，触摸滚动不凭旧坐标乱设信息。
    let refreshRaf = 0;
    const onScrollOrResize = () => {
      if (!lastMouseRef.current || refreshRaf) return;
      if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
      refreshRaf = requestAnimationFrame(() => {
        refreshRaf = 0;
        const pos = lastMouseRef.current;
        if (pos) refreshHoveredAt(pos.x, pos.y);
      });
    };
    window.addEventListener("pointerup", onWindowEnd);
    window.addEventListener("pointercancel", onWindowEnd);
    // v1.0.33 第九轮：切后台/锁屏不一定触发 window blur，指针可能残留
    // 到回前台后被误判捏合；visibilitychange 与失焦同等清理、回前台
    // 恢复键盘焦点信息。
    const onVisibilityChange = () => {
      if (document.hidden) onBlur();
      else onFocus();
    };
    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("scroll", onScrollOrResize, { passive: true });
    window.addEventListener("resize", onScrollOrResize);
    return () => {
      window.removeEventListener("pointerup", onWindowEnd);
      window.removeEventListener("pointercancel", onWindowEnd);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("scroll", onScrollOrResize);
      window.removeEventListener("resize", onScrollOrResize);
      if (refreshRaf) cancelAnimationFrame(refreshRaf);
    };
  }, [refreshHoveredAt, updateHovered]);
  // v1.0.30 第五轮：国家轮廓层 memo 化——拖动/捏合/滚轮缩放每帧只改
  // 外层 transform，此前每帧重建 240 条国家路径的 VDOM 再 diff；层元素
  // 引用不变时 React 直接跳过子树，平移缩放更跟手（悬停/选中/地区变化
  // 时才重建）。
  // v1.0.38：原生 title tips 文案与左下角信息块同格式。
  const regionTitle = (r: WorldMapRegion) =>
    `${r.name} ${countryEnglishName(r.code)}, ${r.code} · ${r.online}/${r.total} online`;
  const unlitTitle = (code: string) =>
    `${countryDisplayName(code)} ${countryEnglishName(code)}, ${code} · 暂无节点`;
  const landLayer = useMemo(() => <path d={WORLD_LAND_PATH} className="world-map-land" />, []);
  const allCountryLayer = useMemo(
    () =>
      Object.entries(WORLD_ALL_COUNTRY_PATHS).map(([code, d]) => {
        const region = regionByCode.get(code);
        // Doraemon 定制 v1.0.30：无精细轮廓的有节点国家（新补坐标的
        // 卢森堡/冰岛等）由本层承担整块高亮，不再只有发光点（选中不描边，靠点标记）。
        const regionClass = region && !WORLD_COUNTRY_PATHS[code]
          ? ` is-region is-${region.state}${selectedRegion === code ? " is-selected" : ""}`
          : "";
        return (
          <path
            key={`all-${code}`}
            data-map-code={code}
            d={d}
            className={`world-map-country-all${regionClass}`}
            focusable="false"
            onMouseEnter={() => updateHovered(code)}
            onClick={(event) => {
              if (region) toggleRegion(code, event);
              else if (!isModifiedClick(event)) { cancelPendingToggle(); updateHovered(code); }
            }}
          >
            <title>{region ? regionTitle(region) : unlitTitle(code)}</title>
          </path>
        );
      }),
    [regionByCode, selectedRegion, toggleRegion, updateHovered, cancelPendingToggle],
  );
  // v1.0.32 第七轮：未点亮国家补 onClick 只显示信息不筛选——手机没有
  // 悬停，此前点按未点亮国家（全部国家层与港/澳/新补层）毫无反应，
  // 标题行「暂无节点」信息永远出不来；顺带取消待定的延迟筛选，
  // 用户已改点别处，旧筛选不该在 280ms 后自己落地。
  const fineUnlitLayer = useMemo(
    () =>
      Object.entries(WORLD_COUNTRY_PATHS)
        .filter(([code]) => !WORLD_ALL_COUNTRY_PATHS[code] && !regionByCode.has(code))
        .map(([code, d]) => (
          <path
            key={`fine-unlit-${code}`}
            data-map-code={code}
            d={d}
            className="world-map-country-all"
            focusable="false"
            onMouseEnter={() => updateHovered(code)}
            onClick={(event) => { if (!isModifiedClick(event)) { cancelPendingToggle(); updateHovered(code); } }}
          >
            <title>{unlitTitle(code)}</title>
          </path>
        )),
    [regionByCode, updateHovered, cancelPendingToggle],
  );
  const regionCountryLayer = useMemo(
    () =>
      regions.map((r) =>
        WORLD_COUNTRY_PATHS[r.code] ? (
          <path
            key={`country-${r.code}`}
            data-map-code={r.code}
            d={WORLD_COUNTRY_PATHS[r.code]}
            className={`world-map-country is-${r.state}${selectedRegion === r.code ? " is-selected" : ""}`}
            focusable="false"
            onMouseEnter={() => updateHovered(r.code)}
            onClick={(event) => toggleRegion(r.code, event)}
          >
            <title>{regionTitle(r)}</title>
          </path>
        ) : null,
      ),
    [regions, selectedRegion, toggleRegion, updateHovered],
  );
  // v1.0.43 性能：国家 hover 高亮改直接切 DOM class，不再让 hoveredCode
  // 进入三层路径 memo 的依赖——此前鼠标每跨一个国家就重建 173 条 path
  // JSX 并整层 diff。信息块仍走 hoveredCode state（只重渲染小块）。
  useEffect(() => {
    const root = cardRef.current;
    if (!root || !hoveredCode) return;
    const cls = regionByCode.has(hoveredCode) ? "is-hovered" : "is-hovered-unlit";
    const els = root.querySelectorAll(`path[data-map-code="${hoveredCode}"]`);
    els.forEach((el) => el.classList.add(cls));
    return () => els.forEach((el) => el.classList.remove(cls));
  }, [hoveredCode, regionByCode, allCountryLayer, fineUnlitLayer, regionCountryLayer]);
  return (
    <article ref={cardRef} className={`overview-card world-map-card${hovered || hoveredUnlit ? " has-head-info" : ""}${mapVisible ? "" : " is-map-offscreen"}`} data-metric="world-map" aria-label="World Map">
      <div className="overview-card-head">
        <span className="overview-card-label">World Map<span className="world-map-label-sub"> · Node Distribution</span></span>
        {/* Doraemon 定制：手机点按国家后信息显示在标题行右侧小块，不弹窗遮地图；桌面隐藏，仍用左下角弹窗。 */}
        {hovered ? (
          <span className={`world-map-head-info is-${hovered.state}`}>
<span>{hovered.name} {countryEnglishName(hovered.code)}, {hovered.code} · {hovered.online}/{hovered.total} online</span>
          </span>
        ) : hoveredUnlit ? (
          <span className="world-map-head-info is-unlit">
<span>{hoveredUnlit.name} {hoveredUnlit.englishName}, {hoveredUnlit.code} · 暂无节点</span>
          </span>
        ) : null}
        {/* v1.0.31 第六轮：计数单复数（1 region / 1 node，此前恒复数）。 */}
        <span className="world-map-count">{regionCount} {regionCount === 1 ? "region" : "regions"} · {nodes.length} {nodes.length === 1 ? "node" : "nodes"} · {lit} lit</span>
      </div>
      {/* v1.0.32 第七轮：wrap 层跟踪鼠标位置（含缩放按钮上方），离开
          时清掉旧坐标——此前只在 SVG 内记位置，鼠标移出后滚动页面
          会按旧坐标把悬停信息复活在没人指的国家上。
          v1.0.32 第八轮：键盘焦点在节点点上时鼠标离开恢复焦点国家
          信息，不清成空白（焦点环还在、信息却没了对不上）。 */}
      <div
        className="world-map-wrap"
        onMouseMove={(event) => { lastMouseRef.current = { x: event.clientX, y: event.clientY }; }}
        onMouseLeave={() => { lastMouseRef.current = null; updateHovered(focusedCodeRef.current); }}
      >
        {/* viewBox 与 worldLandPath / worldMap 投影一致：1000x395，纬度 84~-58 */}
        <svg
          ref={svgRef}
          className={`world-map-svg${zoom.k > 1 ? " is-zoomed" : ""}`}
          viewBox={`0 0 1000 ${viewH}`}
          preserveAspectRatio="xMidYMid meet"
          role="group"
          aria-label={`已点亮 ${lit} 个地区`}
          onMouseMove={(event) => {
            lastMouseRef.current = { x: event.clientX, y: event.clientY };
            // Doraemon 定制 v1.0.30 追加：悬停按鼠标下实际元素实时判定——
            // 滚轮缩放/拖动后地图在静止光标下移动，mouseEnter 不重发，
            // 信息块会停留在旧国家；mousemove 里按 data-map-code 纠正。
            // 拖动/捏合中不更新（信息块不闪），松手后下一次移动恢复。
            if (event.buttons === 0 && pointersRef.current.size === 0) dragMovedRef.current = false;
            if (dragMovedRef.current) return;
            updateHovered(resolveCodeAt(event.target as Element, event.clientX, event.clientY));
          }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endPointer}
          onPointerCancel={endPointer}
          onClickCapture={(event) => {
            // 拖动/捏合后的 click 不触发国家选中。
            if (dragMovedRef.current) { event.stopPropagation(); dragMovedRef.current = false; }
          }}
          onDoubleClick={(event) => {
            // v1.0.30 第五轮：桌面双击地图以光标为焦点放大、Shift+双击
            // 缩小（地图通用手势，此前双击国家只是筛选开关两次净无变化）。
            // 只认鼠标，手机双击点按仍是选/取消筛选，不误缩放。
            const pointerType = (event as unknown as PointerEvent).pointerType;
            if (pointerType && pointerType !== "mouse") return;
            if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
            cancelPendingToggle();
            const focal = toViewBox(event.clientX, event.clientY);
            zoomAt(event.shiftKey ? 1 / 1.4 : 1.4, focal.x, focal.y);
            scheduleHoverRefresh(event.clientX, event.clientY);
          }}
          onClick={(event) => {
            // 点海洋/空白处清除悬停信息（触摸点按后信息块不残留）；
            // v1.0.32 第七轮：一并取消待定的延迟筛选，用户已改点别处。
            const target = event.target as Element;
            if (!isModifiedClick(event) && (target === event.currentTarget || target.classList.contains("world-map-land"))) {
              cancelPendingToggle();
              updateHovered(null);
            }
          }}
        >
          <g transform={`translate(${zoom.x} ${zoom.y}) scale(${zoom.k})`}>
          <g transform={`scale(1 ${stretchY})`}>
          {landLayer}
          {/* Doraemon 定制 v1.0.11：全部国家悬停层（50m 轮廓，透明填充
              只接悬停）——没点亮悬停淡蓝灰+左下角显示国家名，点击不筛选；
              有节点国家由上层精细轮廓接管绿色高亮与点击筛选。
              v1.0.30 第四轮：港/澳/新只有精细轮廓、不在全部国家层，
              无节点时补一层未点亮悬停（淡蓝灰+国家名）。
              有节点国家整块高亮（在线绿/全离线红/未知灰），
              悬停整块或发光点都触发左下角信息块。
              三层均 memo 化（见上方 landLayer 等），拖动缩放不重建。 */}
          {allCountryLayer}
          {fineUnlitLayer}
          {regionCountryLayer}
          </g>
          {/* v1.0.31 第六轮：星/圆点反缩放只除 zoom.k——viewBox 纵向拉高后
              横纵每单位像素相等，再除 stretchY 会把手机圆点/星压成扁椭圆
              （高只有宽的 395/510）。位置仍按 y*stretchY 对齐拉高后的陆地。
              Doraemon 定制 v1.0.3：中国北京五角星（红星金边），在缩放组内
              随拖动/缩放变换；pointer-events none 不拦截国家点击筛选，
              画在节点点之下不抢节点。v1.0.45 星标外径 9→5.5（约六成），位置不变。 */}
          <g transform={`translate(${BEIJING_STAR.x} ${BEIJING_STAR.y * stretchY}) scale(${1 / zoom.k})`}>
            <polygon
              className="world-map-beijing-star"
              points={starPoints(0, 0, 5.5, 2.2)}
              aria-hidden="true"
            />
          </g>
          {/* Doraemon 定制 v1.0.30 第三轮：节点多的地区点先画（垫底）、
              少的后画在上层——港/澳、欧盟/德国等近邻点重叠时小地区
              圆点仍点得到，不被大地区圆点整颗盖住。
              点可键盘聚焦（Tab+回车/空格筛选，地区栏关闭时键盘也有入口，
              此前国家/点全不可聚焦，键盘用户只能用胶囊），焦点环走 CSS
              圆点描边，不画国家包围盒蓝框。
              v1.0.32 第七轮：点 DOM 顺序只按节点数稳定排序，不再按
              悬停/选中重排置顶——聚焦触发悬停后重排会搬动已聚焦的
              DOM 节点，浏览器可能丢焦点、悬停随之闪退；置顶效果改由
              下方 overlay 描边层承担（不接指针、不进 Tab 序）。 */}
          {[...regions]
            .sort((a, b) => b.total - a.total)
            .map((r) => (
            <g
              key={r.code}
              data-map-code={r.code}
              className={`world-map-point is-${r.state}${hoveredCode === r.code ? " is-hovered" : ""}${selectedRegion === r.code ? " is-selected" : ""}`}
              tabIndex={0}
              role="button"
              aria-pressed={selectedRegion === r.code}
              aria-label={`${r.name} ${countryEnglishName(r.code)}, ${r.code}，${r.online}/${r.total} online`}
              onMouseEnter={(event) => updateHovered(resolveCodeAt(event.currentTarget, event.clientX, event.clientY) ?? r.code)}
              onFocus={(event) => {
                // v1.0.33 第九轮：不清鼠标坐标——键盘 Tab 离开时 blur 要
                // 按鼠标实际位置恢复悬停（见 onBlur），清掉后鼠标明明
                // 还停在圆点上信息却消失。
                updateFocused(r.code);
                updateHovered(r.code);
                // v1.0.32 第八轮：仅键盘聚焦（focus-visible）时把视口外
                // 的点平移进来；鼠标点击聚焦的点本就可见，不跳图。
                if (event.currentTarget.matches(":focus-visible")) ensureRegionVisible(r);
              }}
              onBlur={() => {
                if (focusedCodeRef.current === r.code) updateFocused(null);
                if (hoveredCodeRef.current === r.code) {
                  // v1.0.33 第九轮：鼠标还停在地图上时按其位置恢复悬停
                  // （Tab 离开但鼠标压着圆点，信息不该消失；鼠标在邻国
                  // 则切到邻国、在海洋/按钮上则清除）；鼠标已离开地图
                  // （坐标已清）才直接清除。
                  const pos = lastMouseRef.current;
                  if (pos) refreshHoveredAt(pos.x, pos.y);
                  else updateHovered(null);
                }
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  // v1.0.32 第七轮：长按回车/空格的重复 keydown 不反复
                  // 开关筛选（原生按钮空格在抬起时才激活一次）。
                  if (!event.repeat) toggleRegion(r.code, undefined, true);
                }
              }}
              onClick={(event) => {
                // v1.0.33 第九轮：按最近圆心选地区（见 resolveCodeAt）；
                // 桌面命中圈外扩区压着未点亮邻国陆地时只显示其信息
                // 不筛选。键盘合成 click（detail=0）无坐标，用本点地区。
                const resolved = event.detail === 0
                  ? r.code
                  : resolveCodeAt(event.currentTarget, event.clientX, event.clientY) ?? r.code;
                if (regionByCode.has(resolved)) toggleRegion(resolved, event);
                else if (!isModifiedClick(event)) { cancelPendingToggle(); updateHovered(resolved); }
              }}
              transform={`translate(${r.x} ${r.y * stretchY}) scale(${1 / zoom.k})`}
            >
              <title>{regionTitle(r)}</title>
              {/* v1.0.30 第三轮：圆点反缩放——放大 4 倍时点/光晕/星保持
                  屏幕尺寸不变，不再膨胀盖住邻国（此前 r6 变 r24）。
                  v1.0.33 第九轮：半径走 JSX r 属性不再走 CSS r 几何
                  属性——Safari 不支持 CSS r，手机命中圈放大与悬停
                  圆点放大在 iOS 上此前一直不生效。 */}
              <circle cx={0} cy={0} r={16} className="world-map-halo" />
              {/* Doraemon 定制：点亮圆圈光晕外环 */}
              <circle cx={0} cy={0} r={hoveredCode === r.code ? 14 : 11} className="world-map-ring" />
              <circle cx={0} cy={0} r={hoveredCode === r.code ? 8 : 6} className="world-map-dot" />
              {/* 透明命中圈：手机上圆点只有约 4px，港/新/欧盟等小地区
                  靠圆点点选时扩大触摸目标（光晕/外环仍不接指针）；
                  v1.0.30 第四轮 r10→8.5，桌面大图上少抢邻国领土的
                  悬停/点击（光标明明在邻国却显示本国信息）；
                  v1.0.32 第八轮手机 r20，第九轮改 JSX 属性 iOS 才生效。 */}
              <circle cx={0} cy={0} r={isMobileMap ? 20 : 8.5} className="world-map-hit" />
            </g>
          ))}
          {/* v1.0.32 第七轮：悬停/选中/键盘聚焦点的置顶描边层——只画
              外环+圆点盖在邻点之上，不接指针、不进 Tab 序，节点点
              本身 DOM 顺序稳定（见上方排序注释）。 */}
          {regions
            .filter((r) => r.code === hoveredCode || r.code === selectedRegion || r.code === focusedCode)
            .sort((a, b) => {
              const rank = (code: string) => (code === focusedCode ? 2 : code === hoveredCode ? 1 : 0);
              return rank(a.code) - rank(b.code);
            })
            .map((r) => (
              <g
                key={`overlay-${r.code}`}
                aria-hidden="true"
                className={`world-map-point world-map-point-overlay is-${r.state}${hoveredCode === r.code ? " is-hovered" : ""}${selectedRegion === r.code ? " is-selected" : ""}${focusedCode === r.code ? " is-focused" : ""}`}
                transform={`translate(${r.x} ${r.y * stretchY}) scale(${1 / zoom.k})`}
              >
                <circle cx={0} cy={0} r={hoveredCode === r.code ? 14 : 11} className="world-map-ring" />
                <circle cx={0} cy={0} r={hoveredCode === r.code ? 8 : 6} className="world-map-dot" />
              </g>
            ))}
          </g>
        </svg>
        {/* Doraemon 定制：地图缩放按钮（放大/缩小/重置），桌面手机都可用。
            v1.0.30 第三轮：到限用 aria-disabled 而非 disabled——disabled
            会让键盘焦点掉回 body，键盘用户连按缩放时丢位置；点击本身
            已被 zoomAt 钳制，到限点了也无副作用。 */}
        {/* v1.0.30 第四轮：鼠标/键盘焦点移到缩放按钮时清悬停信息——
            按钮在 wrap 内不触发 wrap 的 mouseLeave，此前信息块一直
            挂着旧国家，缩放后也与光标位置对不上。 */}
        <div className="world-map-zoom-controls" onMouseEnter={() => updateHovered(null)} onFocus={() => updateHovered(null)} ref={zoomControlsRef}>
          <button type="button" aria-label="放大地图" aria-disabled={zoom.k >= 4} onClick={() => zoomAt(1.4)}>+</button>
          <button type="button" aria-label="缩小地图" aria-disabled={zoom.k <= 1} onClick={() => zoomAt(1 / 1.4)}>−</button>
          <button type="button" aria-label="重置地图" aria-disabled={zoom.k <= 1} onClick={() => { cancelPendingToggle(); setZoom({ k: 1, x: 0, y: 0 }); }}>⟲</button>
        </div>
        {/* Doraemon 定制 v1.0.20：悬停弹层加长——首行「中文 英文全名, 代码」
            （如 俄罗斯 Russia, RU），次行节点数（暂无节点/在线统计）。 */}
        {hoveredUnlit && (
          <div className="world-map-hover-info is-unlit">
<span className="world-map-hover-name">{hoveredUnlit.name} {hoveredUnlit.englishName}, {hoveredUnlit.code}</span>
            <span className="world-map-hover-count">暂无节点</span>
          </div>
        )}
        {hovered && (
          <div className={`world-map-hover-info is-${hovered.state}`}>
<span className="world-map-hover-name">{hovered.name} {countryEnglishName(hovered.code)}, {hovered.code}</span>
            <span className="world-map-hover-count">
              {hovered.online}/{hovered.total} online · {hovered.total} {hovered.total === 1 ? "node" : "nodes"}
            </span>
          </div>
        )}
      </div>
    </article>
  );
}, worldMapPropsEqual);
