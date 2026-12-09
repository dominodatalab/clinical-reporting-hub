import { Button, Table, Tag, Drawer, Empty } from 'antd';
import type { TableColumnsType } from 'antd';
import dayjs from 'dayjs';
import type { Bundle, Finding } from '../types/domino';
import { getDominoBundleUrl } from '../utils/bundle';
import { severityColor, findingStatusTag } from '../utils/status';

interface FindingsDrawerProps {
  visible?: boolean;
  onClose: () => void;
  bundle: Bundle | null;
}

function FindingsDrawer(props: FindingsDrawerProps) {
  const visible = props.visible;
  const onClose = props.onClose;
  const bundle = props.bundle;
  const findings = bundle ? (bundle._findings || []) : [];
  const findingsPageUrl = bundle ? getDominoBundleUrl(bundle, { findingsPage: true }) : null;

  const columns: TableColumnsType<Finding> = [
    { title: 'Severity', dataIndex: 'severity', key: 'severity', width: 80,
      sorter: function(a, b) { return (a.severity || '').localeCompare(b.severity || ''); },
      render: function(sev) {
        return <Tag color={severityColor(sev)} style={{ color: '#fff', border: 'none', minWidth: 28, textAlign: 'center', fontSize: 11 }}>{sev || '–'}</Tag>;
      }
    },
    { title: 'Name', dataIndex: 'name', key: 'name', width: 180, ellipsis: true,
      render: function(t, r) {
        const findingUrl = bundle && r.id ? getDominoBundleUrl(bundle, { findingId: r.id }) : null;
        if (!findingUrl) return <span style={{ fontWeight: 500, fontSize: 12 }}>{t || '–'}</span>;
        return <a
          href={findingUrl}
          target="_blank"
          rel="noopener noreferrer"
          style={{ fontWeight: 500, fontSize: 12, color: '#543FDE' }}
          title="View finding in Domino"
        >{t || '–'}</a>;
      }
    },
    { title: 'Status', dataIndex: 'status', key: 'status', width: 110,
      render: function(s) { return findingStatusTag(s); }
    },
    { title: 'Assignee', key: 'assignee', width: 120,
      render: function(_, r) {
        const name = r.assignee ? (r.assignee.name || r.assignee.userName) : null;
        return <span style={{ fontSize: 12 }}>{name || '–'}</span>;
      }
    },
    { title: 'Due Date', key: 'dueDate', width: 100,
      render: function(_, r) {
        return r.dueDate ? <span style={{ fontSize: 12 }}>{dayjs(r.dueDate).format('MMM D, YYYY')}</span> : <span style={{ color: '#8F8FA3', fontSize: 12 }}>{'–'}</span>;
      }
    },
    { title: 'Description', key: 'description', ellipsis: true,
      render: function(_, r) {
        return <span style={{ fontSize: 11, color: '#65657B' }}>{r.description || '–'}</span>;
      }
    },
  ];

  return <Drawer
    title={bundle ? 'Findings: ' + bundle.name : 'Findings'}
    open={visible}
    onClose={onClose}
    width={720}
    extra={findingsPageUrl
      ? <Button type="primary" size="small" onClick={function() { window.open(findingsPageUrl!, '_blank'); }} style={{ fontSize: 11 }}>{'↗ View Findings in Domino'}</Button>
      : null}
  >
    {findings.length > 0
      ? <Table
          dataSource={findings}
          rowKey={function(r, i) { return r.id || (i as number); }}
          size="small"
          pagination={findings.length > 10 ? { pageSize: 10 } : false}
          columns={columns}
        />
      : <Empty description="No findings recorded" />}
  </Drawer>;
}

export default FindingsDrawer;
