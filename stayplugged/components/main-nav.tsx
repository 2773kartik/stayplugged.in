"use client"

import Image from "next/image"

import { cn } from "@/lib/utils"
import CustomLink from "./custom-link"
import React from "react"
import { Button } from "./ui/button";

export function MainNav() {
  return (
    <div className="flex items-center gap-4">
      <CustomLink href="/">
        <Button variant="ghost" className="p-0">
          {/* <Image
            src=""
            alt="Home"
            width="32"
            height="32"
            className="min-w-8"
          /> */}
        </Button>
      </CustomLink>
    </div>
  )
}
