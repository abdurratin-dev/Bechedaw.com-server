import { GoogleGenAI } from "@google/genai";
import { Request, Response } from "express";
import { gemniEnv } from "../../config/env.js";

const env = gemniEnv()
const ai = new GoogleGenAI({apiKey : env.gemini_api_key})

export const chatService = async(req : Request,res : Response) =>{
    const interaction = await ai.interactions.create({
        model : env.gemini_model,
        input : "how pen writng black explain 1 line",
        // stream : true
    })

    // for await(const event of interaction){
    //     if(event.event_type === "step.delta"){
    //         console.log(event.delta.content.text);
    //     }
    //     // console.log(event);
    //     // res.write(event)
    // }
    return interaction.output_text
}