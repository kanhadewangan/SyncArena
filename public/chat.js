export const messageLimit=200;

export function validateMessage(value){
    if(typeof value!=='string' || !/[^\s\p{Cf}]/u.test(value))
        return {error:'Enter a message before sending.'};
    if(value.length>messageLimit)
        return {error:'Keep your message to 200 characters.'};
    if(/\p{Cc}/u.test(value))
        return {error:'Use a single line of text.'};
    return {message:value.trim()};
}

export function bindChat(input,button,socket,scope){
    input.maxLength=messageLimit;
    input.addEventListener('input',()=>input.setCustomValidity(''));
    function showError(error){
        input.setCustomValidity(error);
        input.reportValidity();
    }
    function send(){
        if(button.disabled) return;
        const draft=input.value;
        const {message,error}=validateMessage(draft);
        if(error) return showError(error);
        if(!socket.connected) return showError('Reconnect before sending.');
        button.disabled=true;
        const payload=scope?.value==='nearby'?{scope:'nearby',message}:message;
        socket.timeout(5000).emit('chatMessage',payload,(timeout,result)=>{
            button.disabled=false;
            if(input.value!==draft) return;
            if(timeout || result?.error) return showError(result?.error||'Delivery unconfirmed. Check the chat before retrying.');
            input.value='';
            input.setCustomValidity('');
        });
    }
    button.addEventListener('click',send);
    input.addEventListener('keydown',event=>{
        if(event.key==='Enter' && !event.isComposing && !event.repeat){
            event.preventDefault();
            send();
        }
    });
}
