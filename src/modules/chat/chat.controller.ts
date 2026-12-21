import { Request, Response } from "express";
import { chatService } from "./chat.service.js";

export const chatController = async(req : Request , res : Response)=>{
    try {
        const chat = await chatService(req,res);
        res.status(200).json({
            success: true,
            data: chat
        })
    } catch (error : any) {
        res.status(500).json({
            success: false,
            message: error.message || "Failed to process chat message"
        });
    }
}

