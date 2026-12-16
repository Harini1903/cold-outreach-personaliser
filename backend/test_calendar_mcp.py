
import asyncio

from mcp import ClientSession
from mcp.client.streamable_http import streamable_http_client

URL = "https://calendarmcp.googleapis.com/mcp/v1"


async def main():
    async with streamable_http_client(URL) as (read_stream, write_stream):
        async with ClientSession(read_stream, write_stream) as session:
            await session.initialize()

            print("MCP initialized successfully")

            result = await session.call_tool(
                "list_calendars",
                {}
            )

            print("Calendar result:", result)


if __name__ == "__main__":
    asyncio.run(main())
