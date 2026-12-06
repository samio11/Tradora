import { Request, Response } from "express";
import { catchAsync } from "../../app/utils/catchAsync.js";
import { sendResponse } from "../../app/utils/sendResponse.js";
import { aiAssistantService } from "./ai-assistant.service.js";

const chat = catchAsync(async (req: Request, res: Response) => {
  const result = await aiAssistantService.askAssistant({
    organizationId: req.organization!.id,
    organizationName: req.organization!.name,
    currency: req.organization!.currency,
    country: req.organization!.country,
    userId: req.authUser!.id,
    memberRole: req.memberRole!,
    question: req.body.question,
    conversationId: req.body.conversationId,
  });

  if (req.body.stream) {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    res.write(
      `data: ${JSON.stringify({
        type: "meta",
        conversationId: result.conversationId,
        sources: result.sources,
      })}\n\n`
    );

    const words = result.answer.split(/(\s+)/);
    for (let i = 0; i < words.length; i += 4) {
      const chunk = words.slice(i, i + 4).join("");
      res.write(`data: ${JSON.stringify({ type: "delta", content: chunk })}\n\n`);
    }

    res.write(`data: ${JSON.stringify({ type: "done", message: result.message })}\n\n`);
    res.end();
    return;
  }

  sendResponse(res, {
    statusCode: 200,
    message: "AI assistant response generated",
    data: result,
  });
});

const listConversations = catchAsync(async (req: Request, res: Response) => {
  const items = await aiAssistantService.listConversations(
    req.organization!.id,
    req.authUser!.id,
    req.memberRole!
  );
  sendResponse(res, {
    statusCode: 200,
    message: "AI conversations fetched",
    data: items,
  });
});

const getConversation = catchAsync(async (req: Request, res: Response) => {
  const conversation = await aiAssistantService.getConversationById(
    req.organization!.id,
    req.authUser!.id,
    req.memberRole!,
    String(req.params.id)
  );
  sendResponse(res, {
    statusCode: 200,
    message: "AI conversation fetched",
    data: conversation,
  });
});

const deleteConversation = catchAsync(async (req: Request, res: Response) => {
  await aiAssistantService.deleteConversation(
    req.organization!.id,
    req.authUser!.id,
    req.memberRole!,
    String(req.params.id)
  );
  sendResponse(res, {
    statusCode: 200,
    message: "AI conversation deleted",
    data: null,
  });
});

const uploadDocument = catchAsync(async (req: Request, res: Response) => {
  const doc = await aiAssistantService.uploadDocument(
    req.organization!.id,
    req.authUser!.id,
    req.file,
    req.body?.title
  );
  sendResponse(res, {
    statusCode: 201,
    message: "Document uploaded and indexed successfully",
    data: doc,
  });
});

const listDocuments = catchAsync(async (req: Request, res: Response) => {
  const result = await aiAssistantService.listDocuments(
    req.organization!.id,
    req.authUser!.id,
    req.memberRole!,
    req.query as Record<string, unknown>
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Documents fetched successfully",
    meta: result.meta,
    data: result.items,
  });
});

const reprocessDocument = catchAsync(async (req: Request, res: Response) => {
  const doc = await aiAssistantService.reprocessDocument(
    req.organization!.id,
    req.authUser!.id,
    req.memberRole!,
    String(req.params.id)
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Document reprocessed successfully",
    data: doc,
  });
});

const deleteDocument = catchAsync(async (req: Request, res: Response) => {
  await aiAssistantService.deleteDocument(
    req.organization!.id,
    req.authUser!.id,
    req.memberRole!,
    String(req.params.id)
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Document deleted successfully",
    data: null,
  });
});

export const aiAssistantController = {
  chat,
  listConversations,
  getConversation,
  deleteConversation,
  uploadDocument,
  listDocuments,
  reprocessDocument,
  deleteDocument,
};
