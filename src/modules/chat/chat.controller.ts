import { Request, Response } from "express";
import { chatService } from "./chat.service.js";

export const chatController = async(req : Request , res : Response)=>{
    const chat = await chatService(req,res);
    res.status(200).send({
        status : true,
        data : chat
    })
}