import { MousePointer2, Hand, Pencil, Square, Circle, ArrowUpRight, Type, Eraser, Minus } from 'lucide-react';
import { useAppStore, type Tool } from '../store/useAppStore';

const tools: { id: Tool; label: string; Icon: any; enabled: boolean }[] = [
  { id: 'select', label: 'Select', Icon: MousePointer2, enabled: false },
  { id: 'pan', label: 'Pan', Icon: Hand, enabled: true },
  { id: 'pen', label: 'Pen', Icon: Pencil, enabled: true },
  { id: 'rect', label: 'Rectangle', Icon: Square, enabled: true },
  { id: 'circle', label: 'Circle', Icon: Circle, enabled: false },
  { id: 'line', label: 'Line', Icon: Minus, enabled: false },
  { id: 'arrow', label: 'Arrow', Icon: ArrowUpRight, enabled: false },
  { id: 'text', label: 'Text', Icon: Type, enabled: false },
  { id: 'eraser', label: 'Eraser', Icon: Eraser, enabled: false },
];

export default function Toolbar() {
  const active = useAppStore(s => s.tool);
  const setTool = useAppStore(s => s.setTool);
  return (
    <div className="toolbar">
      {tools.map(({ id, label, Icon, enabled }) => (
        <button
          key={id}
          className={"tool-btn" + (active === id ? ' active' : '') + (!enabled ? ' disabled' : '')}
          title={enabled ? label : `${label} (coming soon)`}
          onClick={() => enabled && setTool(id)}
          disabled={!enabled}
        >
          <Icon size={18} />
        </button>
      ))}
    </div>
  );
}
