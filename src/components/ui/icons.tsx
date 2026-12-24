import { forwardRef, type ComponentPropsWithoutRef } from "react";
import { MorphIcon as MorphIconPrimitive, type IconInput } from "morphicons/react";
import {
  AlertTriangle as AlertTriangleData,
  ArrowDown as ArrowDownData,
  ArrowDownToLine as ArrowDownToLineData,
  ArrowDownWideNarrow as ArrowDownWideNarrowData,
  ArrowLeft as ArrowLeftData,
  ArrowUp as ArrowUpData,
  ArrowUpFromLine as ArrowUpFromLineData,
  ArrowUpNarrowWide as ArrowUpNarrowWideData,
  Calendar as CalendarData,
  Check as CheckData,
  ChevronDown as ChevronDownData,
  ChevronLeft as ChevronLeftData,
  ChevronRight as ChevronRightData,
  ChevronUp as ChevronUpData,
  CircleDollarSign as CircleDollarSignData,
  CircuitBoard as CircuitBoardData,
  Clock3 as Clock3Data,
  Copy as CopyData,
  Cpu as CpuData,
  Database as DatabaseData,
  Eye as EyeData,
  EyeOff as EyeOffData,
  Gauge as GaugeData,
  Globe as GlobeData,
  Grid3x3 as Grid3x3Data,
  HardDrive as HardDriveData,
  History as HistoryData,
  House as HouseData,
  LayoutGrid as LayoutGridData,
  LayoutTemplate as LayoutTemplateData,
  List as ListData,
  ListFilter as ListFilterData,
  Lock as LockData,
  LogIn as LogInData,
  MemoryStick as MemoryStickData,
  Monitor as MonitorData,
  Moon as MoonData,
  Network as NetworkData,
  Palette as PaletteData,
  RefreshCw as RefreshCwData,
  RotateCcw as RotateCcwData,
  Rows3 as Rows3Data,
  Save as SaveData,
  Search as SearchData,
  Settings as SettingsData,
  SlidersHorizontal as SlidersHorizontalData,
  Sun as SunData,
  SunMoon as SunMoonData,
  Thermometer as ThermometerData,
  Unplug as UnplugData,
  Wallet as WalletData,
  Wallpaper as WallpaperData,
  Workflow as WorkflowData,
  X as XData,
  Zap as ZapData,
  Activity as ActivityData,
  AppWindow as AppWindowData,
  ArrowLeftRight as ArrowLeftRightData,
  Banknote as BanknoteData,
  Binary as BinaryData,
  Boxes as BoxesData,
  Cable as CableData,
  CalendarClock as CalendarClockData,
  CalendarPlus as CalendarPlusData,
  CalendarSync as CalendarSyncData,
  CalendarX as CalendarXData,
  CaseSensitive as CaseSensitiveData,
  ChartLine as ChartLineData,
  ChartPie as ChartPieData,
  CircleGauge as CircleGaugeData,
  Cog as CogData,
  Coins as CoinsData,
  Container as ContainerData,
  Earth as EarthData,
  FingerprintPattern as FingerprintPatternData,
  FolderTree as FolderTreeData,
  Gpu as GpuData,
  Hash as HashData,
  HeartPulse as HeartPulseData,
  Layers as LayersData,
  ListTree as ListTreeData,
  MapPin as MapPinData,
  MessageSquareText as MessageSquareTextData,
  MonitorCog as MonitorCogData,
  PackageX as PackageXData,
  Percent as PercentData,
  Radio as RadioData,
  RadioTower as RadioTowerData,
  Repeat as RepeatData,
  Scale as ScaleData,
  Server as ServerData,
  ShieldAlert as ShieldAlertData,
  Signal as SignalData,
  Tags as TagsData,
  Terminal as TerminalData,
  Timer as TimerData,
  TimerReset as TimerResetData,
  Type as TypeData,
  Users as UsersData,
  Weight as WeightData,
  Wifi as WifiData,
  WifiOff as WifiOffData,
} from "lucide";

export type IconProps = Omit<ComponentPropsWithoutRef<typeof MorphIconPrimitive>, "icon">;

/**
 * Adapts Lucide's geometry data to morphicons while preserving the familiar
 * icon-component API used throughout the theme. All icons therefore share one
 * renderer, reduced-motion behavior, and stroke treatment.
 */
function createIcon(icon: IconInput, name: string) {
  const Icon = forwardRef<SVGSVGElement, IconProps>(function ThemeMorphIcon(props, ref) {
    return <MorphIconPrimitive {...props} ref={ref as never} icon={icon} />;
  });
  Icon.displayName = name;
  return Icon;
}

export const MorphIcon = forwardRef<SVGSVGElement, ComponentPropsWithoutRef<typeof MorphIconPrimitive>>(
  function ThemeMorphIcon({ spring, className, ...props }, ref) {
    return (
      <MorphIconPrimitive
        {...props}
        className={className}
        ref={ref as never}
        spring={spring}
      />
    );
  },
);
export const iconData = {
  AlertTriangle: AlertTriangleData,
  ArrowDown: ArrowDownData,
  ArrowDownToLine: ArrowDownToLineData,
  ArrowDownWideNarrow: ArrowDownWideNarrowData,
  ArrowLeft: ArrowLeftData,
  ArrowUp: ArrowUpData,
  ArrowUpFromLine: ArrowUpFromLineData,
  ArrowUpNarrowWide: ArrowUpNarrowWideData,
  Calendar: CalendarData,
  Check: CheckData,
  ChevronDown: ChevronDownData,
  ChevronLeft: ChevronLeftData,
  ChevronRight: ChevronRightData,
  ChevronUp: ChevronUpData,
  CircleDollarSign: CircleDollarSignData,
  CircuitBoard: CircuitBoardData,
  Clock3: Clock3Data,
  Copy: CopyData,
  Cpu: CpuData,
  Database: DatabaseData,
  Eye: EyeData,
  EyeOff: EyeOffData,
  Gauge: GaugeData,
  Globe: GlobeData,
  Grid3x3: Grid3x3Data,
  HardDrive: HardDriveData,
  History: HistoryData,
  House: HouseData,
  LayoutGrid: LayoutGridData,
  LayoutTemplate: LayoutTemplateData,
  List: ListData,
  ListFilter: ListFilterData,
  Lock: LockData,
  LogIn: LogInData,
  MemoryStick: MemoryStickData,
  Monitor: MonitorData,
  Moon: MoonData,
  Network: NetworkData,
  Palette: PaletteData,
  RefreshCw: RefreshCwData,
  RotateCcw: RotateCcwData,
  Rows3: Rows3Data,
  Save: SaveData,
  Search: SearchData,
  Settings: SettingsData,
  SlidersHorizontal: SlidersHorizontalData,
  Sun: SunData,
  SunMoon: SunMoonData,
  Thermometer: ThermometerData,
  Unplug: UnplugData,
  Wallet: WalletData,
  Wallpaper: WallpaperData,
  Workflow: WorkflowData,
  X: XData,
  Zap: ZapData,
  Activity: ActivityData,
  AppWindow: AppWindowData,
  ArrowLeftRight: ArrowLeftRightData,
  Banknote: BanknoteData,
  Binary: BinaryData,
  Boxes: BoxesData,
  Cable: CableData,
  CalendarClock: CalendarClockData,
  CalendarPlus: CalendarPlusData,
  CalendarSync: CalendarSyncData,
  CalendarX: CalendarXData,
  CaseSensitive: CaseSensitiveData,
  ChartLine: ChartLineData,
  ChartPie: ChartPieData,
  CircleGauge: CircleGaugeData,
  Cog: CogData,
  Coins: CoinsData,
  Container: ContainerData,
  Earth: EarthData,
  FingerprintPattern: FingerprintPatternData,
  FolderTree: FolderTreeData,
  Gpu: GpuData,
  Hash: HashData,
  HeartPulse: HeartPulseData,
  Layers: LayersData,
  ListTree: ListTreeData,
  MapPin: MapPinData,
  MessageSquareText: MessageSquareTextData,
  MonitorCog: MonitorCogData,
  PackageX: PackageXData,
  Percent: PercentData,
  Radio: RadioData,
  RadioTower: RadioTowerData,
  Repeat: RepeatData,
  Scale: ScaleData,
  Server: ServerData,
  ShieldAlert: ShieldAlertData,
  Signal: SignalData,
  Tags: TagsData,
  Terminal: TerminalData,
  Timer: TimerData,
  TimerReset: TimerResetData,
  Type: TypeData,
  Users: UsersData,
  Weight: WeightData,
  Wifi: WifiData,
  WifiOff: WifiOffData,
} satisfies Record<string, IconInput>;

export const AlertTriangle = createIcon(iconData.AlertTriangle, "AlertTriangle");
export const ArrowDown = createIcon(iconData.ArrowDown, "ArrowDown");
export const ArrowDownToLine = createIcon(iconData.ArrowDownToLine, "ArrowDownToLine");
export const ArrowLeft = createIcon(iconData.ArrowLeft, "ArrowLeft");
export const ArrowUp = createIcon(iconData.ArrowUp, "ArrowUp");
export const ArrowUpFromLine = createIcon(iconData.ArrowUpFromLine, "ArrowUpFromLine");
export const Calendar = createIcon(iconData.Calendar, "Calendar");
export const Check = createIcon(iconData.Check, "Check");
export const ChevronDown = createIcon(iconData.ChevronDown, "ChevronDown");
export const ChevronLeft = createIcon(iconData.ChevronLeft, "ChevronLeft");
export const ChevronUp = createIcon(iconData.ChevronUp, "ChevronUp");
export const CircleDollarSign = createIcon(iconData.CircleDollarSign, "CircleDollarSign");
export const CircuitBoard = createIcon(iconData.CircuitBoard, "CircuitBoard");
export const Clock3 = createIcon(iconData.Clock3, "Clock3");
export const Copy = createIcon(iconData.Copy, "Copy");
export const Cpu = createIcon(iconData.Cpu, "Cpu");
export const Database = createIcon(iconData.Database, "Database");
export const Eye = createIcon(iconData.Eye, "Eye");
export const EyeOff = createIcon(iconData.EyeOff, "EyeOff");
export const Gauge = createIcon(iconData.Gauge, "Gauge");
export const Globe = createIcon(iconData.Globe, "Globe");
export const Grid3x3 = createIcon(iconData.Grid3x3, "Grid3x3");
export const HardDrive = createIcon(iconData.HardDrive, "HardDrive");
export const History = createIcon(iconData.History, "History");
export const House = createIcon(iconData.House, "House");
export const LayoutGrid = createIcon(iconData.LayoutGrid, "LayoutGrid");
export const LayoutTemplate = createIcon(iconData.LayoutTemplate, "LayoutTemplate");
export const List = createIcon(iconData.List, "List");
export const ListFilter = createIcon(iconData.ListFilter, "ListFilter");
export const Lock = createIcon(iconData.Lock, "Lock");
export const LogIn = createIcon(iconData.LogIn, "LogIn");
export const MemoryStick = createIcon(iconData.MemoryStick, "MemoryStick");
export const Monitor = createIcon(iconData.Monitor, "Monitor");
export const Network = createIcon(iconData.Network, "Network");
export const Palette = createIcon(iconData.Palette, "Palette");
export const RefreshCw = createIcon(iconData.RefreshCw, "RefreshCw");
export const RotateCcw = createIcon(iconData.RotateCcw, "RotateCcw");
export const Rows3 = createIcon(iconData.Rows3, "Rows3");
export const Save = createIcon(iconData.Save, "Save");
export const Search = createIcon(iconData.Search, "Search");
export const Settings = createIcon(iconData.Settings, "Settings");
export const SlidersHorizontal = createIcon(iconData.SlidersHorizontal, "SlidersHorizontal");
export const Thermometer = createIcon(iconData.Thermometer, "Thermometer");
export const Unplug = createIcon(iconData.Unplug, "Unplug");
export const Wallet = createIcon(iconData.Wallet, "Wallet");
export const Wallpaper = createIcon(iconData.Wallpaper, "Wallpaper");
export const Workflow = createIcon(iconData.Workflow, "Workflow");
export const X = createIcon(iconData.X, "X");
export const Zap = createIcon(iconData.Zap, "Zap");
export const Activity = createIcon(iconData.Activity, "Activity");
export const AppWindow = createIcon(iconData.AppWindow, "AppWindow");
export const ArrowLeftRight = createIcon(iconData.ArrowLeftRight, "ArrowLeftRight");
export const Banknote = createIcon(iconData.Banknote, "Banknote");
export const Binary = createIcon(iconData.Binary, "Binary");
export const Boxes = createIcon(iconData.Boxes, "Boxes");
export const Cable = createIcon(iconData.Cable, "Cable");
export const CalendarClock = createIcon(iconData.CalendarClock, "CalendarClock");
export const CalendarPlus = createIcon(iconData.CalendarPlus, "CalendarPlus");
export const CalendarSync = createIcon(iconData.CalendarSync, "CalendarSync");
export const CalendarX = createIcon(iconData.CalendarX, "CalendarX");
export const CaseSensitive = createIcon(iconData.CaseSensitive, "CaseSensitive");
export const ChartLine = createIcon(iconData.ChartLine, "ChartLine");
export const ChartPie = createIcon(iconData.ChartPie, "ChartPie");
export const CircleGauge = createIcon(iconData.CircleGauge, "CircleGauge");
export const Cog = createIcon(iconData.Cog, "Cog");
export const Coins = createIcon(iconData.Coins, "Coins");
export const Container = createIcon(iconData.Container, "Container");
export const Earth = createIcon(iconData.Earth, "Earth");
export const FingerprintPattern = createIcon(iconData.FingerprintPattern, "FingerprintPattern");
export const FolderTree = createIcon(iconData.FolderTree, "FolderTree");
export const Gpu = createIcon(iconData.Gpu, "Gpu");
export const Hash = createIcon(iconData.Hash, "Hash");
export const HeartPulse = createIcon(iconData.HeartPulse, "HeartPulse");
export const Layers = createIcon(iconData.Layers, "Layers");
export const ListTree = createIcon(iconData.ListTree, "ListTree");
export const MapPin = createIcon(iconData.MapPin, "MapPin");
export const MessageSquareText = createIcon(iconData.MessageSquareText, "MessageSquareText");
export const MonitorCog = createIcon(iconData.MonitorCog, "MonitorCog");
export const PackageX = createIcon(iconData.PackageX, "PackageX");
export const Percent = createIcon(iconData.Percent, "Percent");
export const Radio = createIcon(iconData.Radio, "Radio");
export const RadioTower = createIcon(iconData.RadioTower, "RadioTower");
export const Repeat = createIcon(iconData.Repeat, "Repeat");
export const Scale = createIcon(iconData.Scale, "Scale");
export const Server = createIcon(iconData.Server, "Server");
export const ShieldAlert = createIcon(iconData.ShieldAlert, "ShieldAlert");
export const Signal = createIcon(iconData.Signal, "Signal");
export const Tags = createIcon(iconData.Tags, "Tags");
export const Terminal = createIcon(iconData.Terminal, "Terminal");
export const Timer = createIcon(iconData.Timer, "Timer");
export const TimerReset = createIcon(iconData.TimerReset, "TimerReset");
export const Type = createIcon(iconData.Type, "Type");
export const Users = createIcon(iconData.Users, "Users");
export const Weight = createIcon(iconData.Weight, "Weight");
export const Wifi = createIcon(iconData.Wifi, "Wifi");
export const WifiOff = createIcon(iconData.WifiOff, "WifiOff");
