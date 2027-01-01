import type { ImportReport, PickedFile } from '@/domain/importReport';
import { createImportController } from '@/services/importController';

const FILE: PickedFile = { name: 'Jam.mp3', uri: 'content://jam' };

/** Something that a test ends when it wants to. */
function pending<Value>() {
  let resolve: (value: Value) => void = () => undefined;
  const promise = new Promise<Value>((done) => (resolve = done));
  return { promise, resolve };
}

describe('import controller', () => {
  it('opens one picker and runs one import at a time', async () => {
    const choice = pending<PickedFile[]>();
    const report = pending<ImportReport>();
    const pickAudioFiles = jest.fn(() => choice.promise);
    const importFiles = jest.fn(() => report.promise);
    const controller = createImportController({ pickAudioFiles }, { importFiles });

    const first = controller.pickAndImport();
    expect(await controller.pickAndImport()).toEqual({ ok: true, value: 0 });
    choice.resolve([FILE]);
    expect(await first).toEqual({ ok: true, value: 1 });

    expect(controller.store.getState().status).toBe('running');
    expect(await controller.pickAndImport()).toEqual({ ok: true, value: 0 });
    expect(pickAudioFiles).toHaveBeenCalledTimes(1);
    expect(importFiles).toHaveBeenCalledTimes(1);
  });

  it('can open the picker again after a failure', async () => {
    const pickAudioFiles = jest.fn().mockRejectedValueOnce(new Error('busy')).mockResolvedValue([]);
    const controller = createImportController({ pickAudioFiles }, { importFiles: jest.fn() });

    expect(await controller.pickAndImport()).toEqual({ ok: false, problem: 'PICKER_FAILED' });
    expect(await controller.pickAndImport()).toEqual({ ok: true, value: 0 });
    expect(pickAudioFiles).toHaveBeenCalledTimes(2);
  });
});
