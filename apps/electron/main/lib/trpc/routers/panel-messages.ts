import { z } from 'zod'
import { router, protectedProcedure } from '../trpc'
import { supabase } from '../../supabase/client'
import { getStorageAdapter, isLocalStorageMode } from '../../storage'
import log from 'electron-log'

function toRow(message: {
    id: string
    userId: string
    panelType: string
    sourceId: string
    tabType?: string | null
    role: string
    content: string
    metadata?: unknown
    modelId?: string | null
    modelName?: string | null
    createdAt: Date
    updatedAt: Date
}) {
    return {
        id: message.id,
        user_id: message.userId,
        panel_type: message.panelType,
        source_id: message.sourceId,
        tab_type: message.tabType ?? null,
        role: message.role,
        content: message.content,
        metadata: message.metadata || {},
        model_id: message.modelId ?? null,
        model_name: message.modelName ?? null,
        created_at: message.createdAt.toISOString(),
        updated_at: message.updatedAt.toISOString(),
    }
}

export const panelMessagesRouter = router({
    list: protectedProcedure
        .input(z.object({
            panelType: z.enum(['pdf_chat', 'agent_panel']),
            sourceId: z.string(),
            tabType: z.enum(['excel', 'doc', 'pdf', 'ideas']).optional()
        }))
        .query(async ({ ctx, input }) => {
            if (isLocalStorageMode()) {
                const adapter = await getStorageAdapter()
                const rows = await adapter.panelMessages.list(
                    input.panelType,
                    input.sourceId,
                    ctx.userId,
                    input.tabType
                )
                return rows.map(toRow)
            }

            let query = supabase
                .from('panel_messages')
                .select('*')
                .eq('user_id', ctx.userId)
                .eq('panel_type', input.panelType)
                .eq('source_id', input.sourceId)
                .order('created_at', { ascending: true })

            if (input.panelType === 'agent_panel' && input.tabType) {
                query = query.eq('tab_type', input.tabType)
            }

            const { data, error } = await query

            if (error) {
                log.error('[PanelMessagesRouter] Error fetching messages:', error)
                throw new Error(error.message)
            }

            return data || []
        }),

    add: protectedProcedure
        .input(z.object({
            panelType: z.enum(['pdf_chat', 'agent_panel']),
            sourceId: z.string(),
            tabType: z.enum(['excel', 'doc', 'pdf', 'ideas']).optional(),
            role: z.enum(['user', 'assistant']),
            content: z.string(),
            metadata: z.any().optional(),
            modelId: z.string().optional(),
            modelName: z.string().optional()
        }))
        .mutation(async ({ ctx, input }) => {
            if (isLocalStorageMode()) {
                const adapter = await getStorageAdapter()
                const created = await adapter.panelMessages.add({
                    userId: ctx.userId,
                    panelType: input.panelType,
                    sourceId: input.sourceId,
                    tabType: input.panelType === 'agent_panel' ? input.tabType : undefined,
                    role: input.role,
                    content: input.content,
                    metadata: input.metadata || {},
                    modelId: input.modelId,
                    modelName: input.modelName,
                })
                return toRow(created)
            }

            const insertPayload: Record<string, unknown> = {
                user_id: ctx.userId,
                panel_type: input.panelType,
                source_id: input.sourceId,
                role: input.role,
                content: input.content,
                metadata: input.metadata || {}
            }

            if (input.panelType === 'agent_panel' && input.tabType) {
                insertPayload.tab_type = input.tabType
            }

            if (input.modelId) insertPayload.model_id = input.modelId
            if (input.modelName) insertPayload.model_name = input.modelName

            const { data, error } = await supabase
                .from('panel_messages')
                .insert(insertPayload)
                .select()
                .single()

            if (error) {
                log.error('[PanelMessagesRouter] Error inserting message:', error)
                throw new Error(error.message)
            }

            return data
        }),

    update: protectedProcedure
        .input(z.object({
            id: z.string().uuid(),
            content: z.string().optional(),
            metadata: z.any().optional()
        }))
        .mutation(async ({ ctx, input }) => {
            if (isLocalStorageMode()) {
                const adapter = await getStorageAdapter()
                const existing = await adapter.panelMessages.get(input.id, ctx.userId)
                if (!existing) throw new Error('Message not found or access denied')
                const updated = await adapter.panelMessages.update(input.id, ctx.userId, {
                    content: input.content,
                    metadata: input.metadata,
                })
                return toRow(updated)
            }

            const { data: message } = await supabase
                .from('panel_messages')
                .select('id')
                .eq('id', input.id)
                .eq('user_id', ctx.userId)
                .maybeSingle()

            if (!message) {
                throw new Error('Message not found or access denied')
            }

            const updateData: Record<string, unknown> = {}

            if (input.content !== undefined) updateData.content = input.content
            if (input.metadata !== undefined) updateData.metadata = input.metadata

            const { data, error } = await supabase
                .from('panel_messages')
                .update(updateData)
                .eq('id', input.id)
                .select()
                .single()

            if (error) {
                log.error('[PanelMessagesRouter] Error updating message:', error)
                throw new Error(error.message)
            }

            return data
        }),

    delete: protectedProcedure
        .input(z.object({ id: z.string().uuid() }))
        .mutation(async ({ ctx, input }) => {
            if (isLocalStorageMode()) {
                const adapter = await getStorageAdapter()
                const existing = await adapter.panelMessages.get(input.id, ctx.userId)
                if (!existing) throw new Error('Message not found or access denied')
                await adapter.panelMessages.delete(input.id, ctx.userId)
                return { success: true }
            }

            const { data: message } = await supabase
                .from('panel_messages')
                .select('id')
                .eq('id', input.id)
                .eq('user_id', ctx.userId)
                .maybeSingle()

            if (!message) {
                throw new Error('Message not found or access denied')
            }

            const { error } = await supabase
                .from('panel_messages')
                .delete()
                .eq('id', input.id)

            if (error) {
                log.error('[PanelMessagesRouter] Error deleting message:', error)
                throw new Error(error.message)
            }

            return { success: true }
        }),

    clear: protectedProcedure
        .input(z.object({
            panelType: z.enum(['pdf_chat', 'agent_panel']),
            sourceId: z.string(),
            tabType: z.enum(['excel', 'doc', 'pdf', 'ideas']).optional()
        }))
        .mutation(async ({ ctx, input }) => {
            if (isLocalStorageMode()) {
                const adapter = await getStorageAdapter()
                await adapter.panelMessages.clear(
                    input.panelType,
                    input.sourceId,
                    ctx.userId,
                    input.tabType
                )
                return { success: true }
            }

            let query = supabase
                .from('panel_messages')
                .delete()
                .eq('user_id', ctx.userId)
                .eq('panel_type', input.panelType)
                .eq('source_id', input.sourceId)

            if (input.panelType === 'agent_panel' && input.tabType) {
                query = query.eq('tab_type', input.tabType)
            }

            const { error } = await query

            if (error) {
                log.error('[PanelMessagesRouter] Error clearing messages:', error)
                throw new Error(error.message)
            }

            return { success: true }
        })
})
