/**
 * @sf/document: modelo de documento, formatos de arquivo (19) e desfazer (5.15).
 * Gravação em disco: '@sf/document/node'.
 */
export type * from './model/types.ts';
export * from './model/properties.ts';
export * from './model/frame.ts';
export * from './model/title-block.ts';
export { createComponent, defaultStoredValue, cleanNumber, type NewComponentOptions, type StoredValue } from './model/component.ts';
export { createPage, DEFAULT_LAYER, FRAME_LAYER } from './model/page.ts';
export { newFileId, nextIdent, nextAutoDesignation, OBJECT_PREFIX, JUNCTION_PREFIX } from './model/ids.ts';
export { walkObjects, findObject, identOf, endpointObject, connectIdent, bindingIndex } from './model/objects.ts';
export { walkPages } from './model/tree.ts';
export * from './model/project.ts';
export * from './model/attributes.ts';
export * from './model/terminations.ts';
export * from './model/failures.ts';
export { EditHistory, type HistoryOptions, type Recipe } from './edit/history.ts';
export * as commands from './edit/commands.ts';
export { linkedMain, parseLabelLink, syncLinkedLabels } from './edit/links.ts';
export type { ConnectKeep, DiagramProps, InstrumentProps } from './edit/commands.ts';
export {
  loadDocument,
  loadPage,
  loadTree,
  savePage,
  saveTree,
  pageToXml,
  treeToXml,
  type LoadOptions,
  type SaveOptions,
  type LoadedDocument,
} from './format/files.ts';
export { FormatError, readLayer } from './format/page-read.ts';
export { writeLayer } from './format/page-write.ts';
export { FORMAT, COORDINATE_COMMENT, looksLikeReferenceRoot } from './format/names.ts';
export { parseXml } from './xml/parse.ts';
export { writeXml } from './xml/write.ts';
export { isGzip } from './format/bytes.ts';
export { parseColor, formatColor, type Argb } from './format/values.ts';
export { XmlSyntaxError } from './xml/parse.ts';
export type { XmlElement, XmlNode, XmlAttrs } from './xml/tree.ts';
