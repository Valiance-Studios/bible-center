import {Menu} from '@mantine/core';
import {BoardCardLayout} from '../BoardCardLayout';
import {sampleBoardPath} from '../boardPaths';
import {ItemsPreview} from '../BoardPreview';
import {itemCount} from '../boardWords';
import {SAMPLE_BOARD} from './sampleBoards';
import classes from '../Boards.module.scss';

/** The sample board on the Boards page. Leave out `onHide` for someone with nowhere to remember it. */
export function SampleBoardCard({onHide}: {onHide?: () => void}) {
  return (
    <BoardCardLayout
      title={SAMPLE_BOARD.title}
      to={sampleBoardPath(SAMPLE_BOARD.id)}
      preview={<ItemsPreview items={SAMPLE_BOARD.items.placed} className={classes.cardPreview} />}
      meta={
        <>
          <span className={classes.sampleTag}>Sample</span> {itemCount(SAMPLE_BOARD.itemCount)}
        </>
      }
      actionsLabel="Actions for the sample board"
      actions={
        onHide && (
          <Menu.Item className={classes.option} onClick={onHide}>
            Hide sample board
          </Menu.Item>
        )
      }
    />
  );
}
