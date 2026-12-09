/**
 * The few Bot API objects Vault reads (https://core.telegram.org/bots/api). Everything is optional on purpose:
 * the answer comes from the network and is checked field by field where it is used.
 */

export interface TgUser {
  id: number
  is_bot?: boolean
  username?: string
}

export interface TgChat {
  id: number
  /** «private», «group», «supergroup» or «channel». */
  type: string
}

export interface TgPhotoSize {
  file_id: string
  width?: number
  height?: number
  file_size?: number
}

export interface TgDocument {
  file_id: string
  file_name?: string
  mime_type?: string
  file_size?: number
}

export interface TgMessage {
  message_id: number
  date: number
  chat: TgChat
  from?: TgUser
  /** A message an inline bot wrote on the person's behalf. */
  via_bot?: TgUser
  text?: string
  caption?: string
  photo?: TgPhotoSize[]
  document?: TgDocument
}

export interface TgUpdate {
  update_id: number
  message?: TgMessage
  edited_message?: TgMessage
  channel_post?: TgMessage
}

export interface TgFile {
  file_id: string
  file_size?: number
  file_path?: string
}
