/** Made-up lines in the spirit of the file from the Smart City project. */
const rules = [
  ".ant-btn-primary:hover { color: #1890ff !important }",
  ".ant-table-thead > tr > th { padding: 7px 9px !important }",
  ".sidebar .menu .item a { margin-left: -3px }",
  ".ant-modal-body { height: calc(100% - 41px) !important }",
  ".header-fix-2 { z-index: 99999 }",
  ".ant-select-selector { border: 1px solid #d9d9d8 !important }",
  ".page-energy .ant-card-head-title { font-size: 15.5px }",
  ".ant-picker-input > input { color: #333 !important }",
  ".ant-tabs-nav::before { border: none !important }",
  ".wrap .wrap .wrap .title { line-height: 21px }",
  ".ant-form-item { margin-bottom: 11px !important }",
];

/** One screen row: enough rules to run off the right edge. */
export const codeRow = (row: number, columns: number) => {
  let text = "";
  for (let index = 0; text.length < columns + 60; index++) text += `${rules[(row * 5 + index * 3 + (row * index) % 4) % rules.length]}  `;
  return text.slice((row * 23) % 60);
};
