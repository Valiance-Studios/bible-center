import type {PlacedItem} from '@/firebase/boardItems';
import type {PrintLayout} from './printContents';
import type {PrintJob} from './useBoardPrint';

import {Alert, Button, Group, Loader, Modal, Radio} from '@mantine/core';
import {ItemsPreview} from '../BoardPreview';
import {missingText} from './printContents';
import {fitPicture, isSmallPrint} from './printLayout';
import classes from './PrintDialog.module.scss';

interface PrintDialogProps {
  job: PrintJob;
  items: readonly PlacedItem[];
  /** The translation's initialism, such as BSB. */
  translation: string;
  onChoose: (layout: PrintLayout) => void;
  onPrint: () => void;
  onPrintAnyway: () => void;
  onClose: () => void;
}

/** The two ways to print a board, each with a small drawing of its pages. */
function LayoutChoices({
  items,
  layout,
  onChoose,
}: {
  items: readonly PlacedItem[];
  layout: PrintLayout;
  onChoose: (layout: PrintLayout) => void;
}) {
  const fit = fitPicture(items);

  return (
    <Radio.Group value={layout} onChange={(value) => onChoose(value as PrintLayout)} aria-label="How to print it">
      <div className={classes.options}>
        <Radio.Card value="picture" className={classes.option}>
          <Radio.Indicator />
          <span className={classes.drawing} aria-hidden="true">
            <span
              className={[classes.paper, fit.isLandscape ? classes.landscape : ''].join(' ')}
              data-mantine-color-scheme="light"
            >
              <ItemsPreview items={items} ratio={fit.page.w / fit.page.h} className={classes.map} />
            </span>
          </span>
          <span className={classes.optionText}>
            <span className={classes.optionName}>As a picture</span>
            <span className={classes.optionDescription}>
              Everything where you placed it, shrunk to fit one page. Text that scrolls is cut off.
            </span>
            {isSmallPrint(fit) && (
              <span className={classes.optionWarning}>This board is large, so its text will print very small.</span>
            )}
          </span>
        </Radio.Card>
        <Radio.Card value="list" className={classes.option}>
          <Radio.Indicator />
          <span className={classes.drawing} aria-hidden="true">
            <span className={[classes.paper, classes.lines].join(' ')}>
              <i className={classes.titleLine} />
              <i />
              <i className={classes.shortLine} />
              <i className={classes.photoLine} />
              <i className={classes.noteLine} />
              <i />
              <i className={classes.shortLine} />
            </span>
          </span>
          <span className={classes.optionText}>
            <span className={classes.optionName}>As a list</span>
            <span className={classes.optionDescription}>
              Every item in full at an easy reading size, on as many pages as it takes.
            </span>
          </span>
        </Radio.Card>
      </div>
    </Radio.Group>
  );
}

/**
 * Asks how to print a board, and says when something on it could not be loaded. For a single item, which prints
 * without asking, it only says that.
 */
export function PrintDialog({job, items, translation, onChoose, onPrint, onPrintAnyway, onClose}: PrintDialogProps) {
  const {subject, stage, missing} = job;
  const hasFailed = stage === 'failed';
  const isLoading = stage === 'loading';
  // Without the photo or verse that was to be printed alone, there is nothing to print.
  const canPrintWithout = !subject.item || subject.item.kind === 'carousel';
  const them = missing.length === 1 ? 'it' : 'them';

  return (
    <Modal
      opened
      onClose={onClose}
      size={560}
      title={subject.item ? 'Print this item' : 'Print this board'}
      classNames={{title: classes.title}}
      closeButtonProps={{'aria-label': 'Close without printing', 'size': 44}}
    >
      {!subject.item && <LayoutChoices items={items} layout={subject.layout} onChoose={onChoose} />}

      {hasFailed ? (
        <Alert color="gray" role="alert" className={classes.problem}>
          {missingText(missing)} Check your connection and try again
          {canPrintWithout ? `, or print without ${them}.` : '.'}
        </Alert>
      ) : (
        <p className={classes.note}>
          Verses print in the {translation}. Your browser’s print window opens next, where you can also save a PDF.
        </p>
      )}

      <Group justify="flex-end" gap={10} className={classes.actions}>
        <Button variant="default" size="md" onClick={onClose}>
          Cancel
        </Button>
        {hasFailed && canPrintWithout && (
          <Button variant="default" size="md" onClick={onPrintAnyway}>
            Print without {them}
          </Button>
        )}
        <Button
          size="md"
          // Not `disabled`, which would lose the keyboard's place.
          aria-disabled={isLoading}
          variant={isLoading ? 'default' : 'filled'}
          leftSection={isLoading ? <Loader size={16} aria-hidden="true" /> : undefined}
          onClick={isLoading ? undefined : onPrint}
        >
          {isLoading ? 'Getting photos ready' : hasFailed ? 'Try again' : 'Print'}
        </Button>
      </Group>
    </Modal>
  );
}
