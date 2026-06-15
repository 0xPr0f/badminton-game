import { Keyboard, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import {
  defaultBindings,
  formatBindingLabel,
  inputActionLabels,
  inputActionOrder,
  mouseButtonCode,
  normalizeCapturedCode,
  rebindAction,
} from "./playerSettings";
import type { ControlsSettings, InputAction } from "./playerSettings";

type Props = {
  controls: ControlsSettings;
  onChange: (controls: ControlsSettings) => void;
};

export function KeybindingsPanel({ controls, onChange }: Props) {
  const [capturing, setCapturing] = useState<InputAction | null>(null);

  useEffect(() => {
    if (!capturing) return;

    const captureKey = (event: KeyboardEvent) => {
      event.preventDefault();
      event.stopPropagation();
      if (event.repeat) return;

      const code = normalizeCapturedCode(event.code);
      onChange({
        ...controls,
        bindings: rebindAction(controls.bindings, capturing, code),
      });
      setCapturing(null);
    };

    const captureMouse = (event: MouseEvent) => {
      event.preventDefault();
      event.stopPropagation();

      if (event.button === 2) {
        window.addEventListener(
          "contextmenu",
          (contextEvent) => {
            contextEvent.preventDefault();
            contextEvent.stopPropagation();
          },
          { capture: true, once: true },
        );
      }

      onChange({
        ...controls,
        bindings: rebindAction(controls.bindings, capturing, mouseButtonCode(event.button)),
      });
      setCapturing(null);
    };

    window.addEventListener("keydown", captureKey, true);
    window.addEventListener("mousedown", captureMouse, true);
    return () => {
      window.removeEventListener("keydown", captureKey, true);
      window.removeEventListener("mousedown", captureMouse, true);
    };
  }, [capturing, controls, onChange]);

  return (
    <section className="settings-group controls-settings-group">
      <div className="settings-title controls-settings-title">
        <Keyboard size={23} />
        <div>
          <strong>Keybindings</strong>
          <small>Action-based controls ready for account synchronization</small>
        </div>
        <button
          className="reset-bindings-button"
          type="button"
          onClick={() => {
            setCapturing(null);
            onChange({ ...controls, bindings: { ...defaultBindings } });
          }}
        >
          <RotateCcw size={15} />
          Reset defaults
        </button>
      </div>

      <div className="binding-grid">
        {inputActionOrder.map((action) => {
          const copy = inputActionLabels[action];
          const isCapturing = capturing === action;
          return (
            <div className="binding-row" key={action}>
              <span>
                <strong>{copy.label}</strong>
                <small>{copy.description}</small>
              </span>
              <button
                type="button"
                className={`binding-key ${isCapturing ? "capturing" : ""}`}
                onClick={() => setCapturing(isCapturing ? null : action)}
              >
                {isCapturing ? "Press any input" : formatBindingLabel(controls.bindings[action])}
              </button>
            </div>
          );
        })}
      </div>

    </section>
  );
}
