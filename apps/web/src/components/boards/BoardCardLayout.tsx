import type {ReactNode} from 'react';

import {Link} from 'react-router';
import {ActionIcon, Menu} from '@mantine/core';
import classes from './Boards.module.scss';

interface BoardCardLayoutProps {
  title: string;
  /** The page the card opens. */
  to: string;
  /** The board's picture, at the card's top. */
  preview: ReactNode;
  /** The line under the title, such as how many items the board has. */
  meta: ReactNode;
  /** Names the menu's button to assistive technology. */
  actionsLabel: string;
  /** The menu's items. Leave out for no menu. */
  actions?: ReactNode;
}

const MoreIcon = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <circle cx="5" cy="12" r="2" />
    <circle cx="12" cy="12" r="2" />
    <circle cx="19" cy="12" r="2" />
  </svg>
);

/** A card on the Boards page: a board's picture, title and menu. The whole card opens the board. */
export function BoardCardLayout({title, to, preview, meta, actionsLabel, actions}: BoardCardLayoutProps) {
  return (
    <article className={classes.card}>
      {preview}
      <div className={classes.cardBody}>
        <div className={classes.cardText}>
          <Link className={classes.cardTitle} to={to}>
            {title}
          </Link>
          <p className={classes.cardMeta}>{meta}</p>
        </div>
        {actions && (
          <Menu position="bottom-end" width={200}>
            <Menu.Target>
              <ActionIcon
                variant="subtle"
                color="gray"
                size={44}
                className={classes.cardActions}
                aria-label={actionsLabel}
              >
                {MoreIcon}
              </ActionIcon>
            </Menu.Target>
            <Menu.Dropdown>{actions}</Menu.Dropdown>
          </Menu>
        )}
      </div>
    </article>
  );
}
