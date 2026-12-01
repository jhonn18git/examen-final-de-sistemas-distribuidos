/*
 * Click nbfs://nbhost/SystemFileSystem/Templates/Licenses/license-default.txt to change this license
 * Click nbfs://nbhost/SystemFileSystem/Templates/Classes/Class.java to edit this template
 */
package kardex;

import com.sun.net.httpserver.*;
import java.io.*;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.*;
import javax.xml.parsers.DocumentBuilderFactory;
import org.w3c.dom.*;

/**
 *
 * @author LAB205-08
 */
public class ServidorKardexSoap {

    static final int PUERTO = 8086;
    static final String RUTA = "/Kardex.asmx";
    static final String NS = "http://tempuri.org/";
    static final Map<String, String> NOMBRES = new HashMap<>();
    static final Map<String, Boolean> MATRICULADOS = new HashMap<>();

    static String operar(String op, Map<String, String> p) throws SoapFault {
        String ru = p.getOrDefault("ru", "").trim();
        if (ru.isEmpty()) throw new SoapFault("Client", "El RU es obligatorio");
        if (op.equals("verificarMatricula")) {
            return "<verificarMatriculaResult>" + MATRICULADOS.getOrDefault(ru, false) + "</verificarMatriculaResult>";
        }
        if (op.equals("nombreEstudiante")) {
            return "<nombreEstudianteResult>" + NOMBRES.getOrDefault(ru, "") + "</nombreEstudianteResult>";
        }
        throw new SoapFault("Client", "Operacion desconocida " + op);
    }

    static void estudiante(String ru, String nombre, boolean matriculado) {
        NOMBRES.put(ru, nombre);
        MATRICULADOS.put(ru, matriculado);
    }

    public static void main(String[] args) throws IOException {
        estudiante("1001", "ANA FLORES ROJAS", true);
        estudiante("1002", "PEDRO ROJAS PAZ", true);
        estudiante("1003", "LUIS VARGAS CRUZ", false);
        estudiante("1004", "CARLA MENDOZA SOTO", true);
        estudiante("1005", "JORGE QUISPE MAMANI", true);
        HttpServer server = HttpServer.create(new InetSocketAddress(PUERTO), 0);
        server.createContext(RUTA, ServidorKardexSoap::atender);
        server.start();
        System.out.println("SOAP KARDEX ACADEMICO en http://localhost:" + PUERTO + RUTA + "   WSDL: ...?wsdl");
    }

    static synchronized void atender(HttpExchange ex) throws IOException {
        if (ex.getRequestMethod().equals("GET")) {
            responder(ex, 200, wsdl("http://localhost:" + PUERTO + RUTA));
            return;
        }
        try {
            Document doc = DocumentBuilderFactory.newDefaultNSInstance().newDocumentBuilder().parse(ex.getRequestBody());
            Element body = (Element) doc.getElementsByTagNameNS("*", "Body").item(0);
            Element operacion = null;
            for (Node n = body.getFirstChild(); n != null; n = n.getNextSibling()) {
                if (n instanceof Element) { operacion = (Element) n; break; }
            }
            Map<String, String> params = new HashMap<>();
            for (Node n = operacion.getFirstChild(); n != null; n = n.getNextSibling()) {
                if (n instanceof Element) params.put(n.getLocalName(), n.getTextContent());
            }
            String op = operacion.getLocalName();
            System.out.println("Llego " + op + " " + params);
            responder(ex, 200, sobre("<" + op + "Response xmlns=\"" + NS + "\">" + operar(op, params) + "</" + op + "Response>"));
        } catch (SoapFault f) {
            responder(ex, 500, sobre("<soap:Fault><faultcode>soap:" + f.codigo + "</faultcode><faultstring>"
                    + f.getMessage() + "</faultstring></soap:Fault>"));
        } catch (Exception e) {
            responder(ex, 500, sobre("<soap:Fault><faultcode>soap:Server</faultcode><faultstring>"
                    + e.getMessage() + "</faultstring></soap:Fault>"));
        }
    }

    static String sobre(String contenido) {
        return "<?xml version=\"1.0\" encoding=\"utf-8\"?><soap:Envelope xmlns:soap=\"http://schemas.xmlsoap.org/soap/envelope/\">"
                + "<soap:Body>" + contenido + "</soap:Body></soap:Envelope>";
    }

    static void responder(HttpExchange ex, int codigo, String xml) throws IOException {
        byte[] b = xml.getBytes(StandardCharsets.UTF_8);
        ex.getResponseHeaders().set("Content-Type", "text/xml; charset=utf-8");
        ex.sendResponseHeaders(codigo, b.length);
        ex.getResponseBody().write(b);
        ex.close();
    }

    static class SoapFault extends Exception {
        final String codigo;
        SoapFault(String codigo, String mensaje) { super(mensaje); this.codigo = codigo; }
    }

    static String wsdl(String url) {
        return """
<?xml version="1.0" encoding="utf-8"?>
<wsdl:definitions xmlns:soap="http://schemas.xmlsoap.org/wsdl/soap/" xmlns:tns="http://tempuri.org/"
    xmlns:s="http://www.w3.org/2001/XMLSchema" xmlns:wsdl="http://schemas.xmlsoap.org/wsdl/"
    targetNamespace="http://tempuri.org/">
  <wsdl:types>
    <s:schema elementFormDefault="qualified" targetNamespace="http://tempuri.org/">
      <s:element name="verificarMatricula"><s:complexType><s:sequence>
        <s:element minOccurs="0" maxOccurs="1" name="ru" type="s:string"/>
      </s:sequence></s:complexType></s:element>
      <s:element name="verificarMatriculaResponse"><s:complexType><s:sequence>
        <s:element minOccurs="1" maxOccurs="1" name="verificarMatriculaResult" type="s:boolean"/>
      </s:sequence></s:complexType></s:element>
      <s:element name="nombreEstudiante"><s:complexType><s:sequence>
        <s:element minOccurs="0" maxOccurs="1" name="ru" type="s:string"/>
      </s:sequence></s:complexType></s:element>
      <s:element name="nombreEstudianteResponse"><s:complexType><s:sequence>
        <s:element minOccurs="0" maxOccurs="1" name="nombreEstudianteResult" type="s:string"/>
      </s:sequence></s:complexType></s:element>
    </s:schema>
  </wsdl:types>
  <wsdl:message name="verificarMatriculaSoapIn"><wsdl:part name="parameters" element="tns:verificarMatricula"/></wsdl:message>
  <wsdl:message name="verificarMatriculaSoapOut"><wsdl:part name="parameters" element="tns:verificarMatriculaResponse"/></wsdl:message>
  <wsdl:message name="nombreEstudianteSoapIn"><wsdl:part name="parameters" element="tns:nombreEstudiante"/></wsdl:message>
  <wsdl:message name="nombreEstudianteSoapOut"><wsdl:part name="parameters" element="tns:nombreEstudianteResponse"/></wsdl:message>
  <wsdl:portType name="KardexSoap">
    <wsdl:operation name="verificarMatricula">
      <wsdl:input message="tns:verificarMatriculaSoapIn"/><wsdl:output message="tns:verificarMatriculaSoapOut"/>
    </wsdl:operation>
    <wsdl:operation name="nombreEstudiante">
      <wsdl:input message="tns:nombreEstudianteSoapIn"/><wsdl:output message="tns:nombreEstudianteSoapOut"/>
    </wsdl:operation>
  </wsdl:portType>
  <wsdl:binding name="KardexSoap" type="tns:KardexSoap">
    <soap:binding transport="http://schemas.xmlsoap.org/soap/http"/>
    <wsdl:operation name="verificarMatricula">
      <soap:operation soapAction="http://tempuri.org/verificarMatricula" style="document"/>
      <wsdl:input><soap:body use="literal"/></wsdl:input><wsdl:output><soap:body use="literal"/></wsdl:output>
    </wsdl:operation>
    <wsdl:operation name="nombreEstudiante">
      <soap:operation soapAction="http://tempuri.org/nombreEstudiante" style="document"/>
      <wsdl:input><soap:body use="literal"/></wsdl:input><wsdl:output><soap:body use="literal"/></wsdl:output>
    </wsdl:operation>
  </wsdl:binding>
  <wsdl:service name="Kardex">
    <wsdl:port name="KardexSoap" binding="tns:KardexSoap">
      <soap:address location="URL"/>
    </wsdl:port>
  </wsdl:service>
</wsdl:definitions>
""".replace("URL", url);
    }
}
