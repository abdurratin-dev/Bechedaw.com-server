import { GoogleGenAI } from "@google/genai";
import { Request, Response } from "express";
import { gemniEnv } from "../../config/env.js";

const env = gemniEnv()
const ai = new GoogleGenAI({apiKey : env.gemini_api_key})

export const chatService = async(req : Request,res : Response) =>{
    const { message } = req.body;

    if (!message || typeof message !== "string" || message.trim().length === 0) {
        throw new Error("Message is required");
    }

    const interaction = await ai.interactions.create({
        model : env.gemini_model,
        input : message,
    })

    return interaction.output_text
}
