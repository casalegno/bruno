import styled from 'styled-components';

export default styled.div`
  color: ${(props) => props.theme.colors.text.subtext0};
  padding: 16px;
  overflow: auto;
  height: 100%;
  .repository-path { overflow-wrap: anywhere; }
  .git-message, select, textarea {
    color: inherit;
    background: ${(props) => props.theme.bg};
    border: 1px solid ${(props) => props.theme.table.border};
    border-radius: 4px;
    padding: 8px;
  }
  .git-file { border-bottom: 1px solid ${(props) => props.theme.table.border}; }
  .git-file-new .git-file-name, .git-file-new .font-mono {
    color: ${(props) => props.theme.colors.text.green};
  }
  .git-file-modified .git-file-name, .git-file-modified .font-mono {
    color: ${(props) => props.theme.colors.text.warning};
  }
  .git-sync-summary {
    font-size: 18px;
    font-weight: 600;
    line-height: 1.5;
  }
  .git-operation-log {
    min-height: 160px;
    resize: vertical;
    font-family: monospace;
    line-height: 1.5;
  }
  .git-file-name { overflow-wrap: anywhere; text-align: left; }
  .git-error { color: ${(props) => props.theme.colors.text.danger}; }
  .git-muted { color: ${(props) => props.theme.colors.text.muted}; }
  pre { white-space: pre-wrap; overflow-wrap: anywhere; font-family: monospace; }
`;
