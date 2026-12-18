import styles from './FilesApp.module.css'

const sidebarItems = ['Home', 'Documents', 'Downloads', 'Pictures', 'Devices']

const mockFiles = [
  { name: 'Projects', type: 'folder', modified: 'Today' },
  { name: 'Screenshots', type: 'folder', modified: 'Yesterday' },
  { name: 'notes.md', type: 'file', modified: '2 days ago' },
  { name: 'design.fig', type: 'file', modified: 'Last week' },
  { name: 'report.pdf', type: 'file', modified: 'Mar 1' },
  { name: 'archive.zip', type: 'file', modified: 'Feb 28' },
]

export function FilesApp({ windowId: _ }: { windowId: string }) {
  return (
    <div className={styles.root}>
      <aside className={styles.sidebar}>
        {sidebarItems.map((item) => (
          <button key={item} className={styles.sidebarItem}>{item}</button>
        ))}
      </aside>
      <main className={styles.content}>
        <div className={styles.toolbar}>
          <span className={styles.breadcrumb}>Home</span>
          <div className={styles.spacer} />
          <button className={styles.viewBtn}>⊞</button>
          <button className={styles.viewBtn}>☰</button>
        </div>
        <div className={styles.grid}>
          {mockFiles.map((f) => (
            <div key={f.name} className={styles.item}>
              <span className={styles.fileIcon}>
                {f.type === 'folder' ? '📁' : '📄'}
              </span>
              <span className={styles.fileName}>{f.name}</span>
              <span className={styles.fileMeta}>{f.modified}</span>
            </div>
          ))}
        </div>
      </main>
    </div>
  )
}
