import type {ReactNode} from 'react';

import {ActionIcon, Modal} from '@mantine/core';
import classes from './Board.module.scss';

interface EditorModalProps {
  title: string;
  onClose: () => void;
  /** Shows a back arrow before the title, from an item's form to its carousel's. */
  onBack?: () => void;
  children: ReactNode;
}

const BackIcon = (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M15 18l-6-6 6-6" />
  </svg>
);

/** The dialog an item's form opens in; on a phone, a sheet from the bottom of the screen. */
export function EditorModal({title, onClose, onBack, children}: EditorModalProps) {
  return (
    <Modal.Root
      opened
      onClose={onClose}
      size={560}
      classNames={{inner: classes.editorInner, content: classes.editorContent}}
    >
      <Modal.Overlay />
      <Modal.Content>
        <Modal.Header>
          {onBack && (
            <ActionIcon
              variant="subtle"
              color="gray"
              size={44}
              className={classes.editorBack}
              aria-label="Back to the carousel"
              onClick={onBack}
            >
              {BackIcon}
            </ActionIcon>
          )}
          <Modal.Title className={classes.editorTitle}>{title}</Modal.Title>
          <Modal.CloseButton aria-label="Close without saving" size={44} />
        </Modal.Header>
        <Modal.Body>{children}</Modal.Body>
      </Modal.Content>
    </Modal.Root>
  );
}
