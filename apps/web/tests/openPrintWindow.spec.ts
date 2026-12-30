import {afterEach, beforeEach, describe, expect, it, vi} from 'vite-plus/test';
import {openPrintWindow} from '@/components/boards/print/openPrintWindow';

const print = vi.fn<() => void>();
const execCommand = vi.fn<(command: string) => boolean>();

describe('opening the print window', () => {
  beforeEach(() => {
    vi.stubGlobal('print', print);
    // jsdom has no `execCommand`.
    Object.defineProperty(document, 'execCommand', {configurable: true, value: execCommand});
  });

  afterEach(() => {
    vi.resetAllMocks();
    Reflect.deleteProperty(window, 'GestureEvent');
    Reflect.deleteProperty(document, 'execCommand');
  });

  it('uses window.print outside WebKit', () => {
    openPrintWindow();

    expect(print).toHaveBeenCalledOnce();
    expect(execCommand).not.toHaveBeenCalled();
  });

  it('uses the print command in WebKit, where window.print waits for open requests', () => {
    Object.defineProperty(window, 'GestureEvent', {configurable: true, value: class {}});
    execCommand.mockReturnValue(true);
    openPrintWindow();

    expect(execCommand).toHaveBeenCalledExactlyOnceWith('print');
    expect(print).not.toHaveBeenCalled();
  });

  it('falls back to window.print when WebKit refuses the command', () => {
    Object.defineProperty(window, 'GestureEvent', {configurable: true, value: class {}});
    execCommand.mockReturnValue(false);
    openPrintWindow();

    expect(print).toHaveBeenCalledOnce();
  });
});
