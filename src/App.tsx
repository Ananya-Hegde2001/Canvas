import InfiniteCanvas from './components/InfiniteCanvas';
import Toolbar from './components/Toolbar';

export default function App() {
  return (
    <div className="app">
      <div className="topbar">
        <div className="brand">Excalidraw Clone</div>
      </div>
      <div className="stage">
        <InfiniteCanvas />
        <Toolbar />
      </div>
    </div>
  );
}
